import os
import pymysql
from flask import Flask, request, jsonify, session, send_from_directory, render_template
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__, static_folder='../ui', template_folder='../ui')
app.secret_key = 'super_secret_local_key'

# Store the OpenAI client in a global variable or instantiate per request
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

def get_db_connection(creds):
    return pymysql.connect(
        host=creds.get('host', 'localhost'),
        port=int(creds.get('port', 3306)),
        user=creds.get('user', 'root'),
        password=creds.get('password', ''),
        database=creds.get('database', ''),
        cursorclass=pymysql.cursors.DictCursor
    )

def get_database_schema(creds):
    """Retrieve schema definitions (tables and columns) to help OpenAI generate accurate queries."""
    schema_info = ""
    try:
        connection = get_db_connection(creds)
        with connection.cursor() as cursor:
            # First, get all tables
            cursor.execute("SHOW TABLES")
            tables = [list(row.values())[0] for row in cursor.fetchall()]

            for table in tables:
                cursor.execute(f"DESCRIBE `{table}`")
                columns = cursor.fetchall()
                col_defs = [f"{col['Field']} ({col['Type']})" for col in columns]
                schema_info += f"Table: {table}\nColumns: {', '.join(col_defs)}\n\n"
        connection.close()
    except Exception as e:
        print(f"Error fetching schema: {e}")
        pass
    return schema_info

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('../ui', path)

@app.route('/api/connect', methods=['POST'])
def connect_db():
    data = request.json
    try:
        # Test connection
        conn = get_db_connection(data)
        conn.ping(reconnect=False)
        conn.close()
        
        # Save credentials in session for future requests
        session['db_creds'] = {
            'host': data.get('host'),
            'port': data.get('port'),
            'user': data.get('user'),
            'password': data.get('password'),
            'database': data.get('database')
        }
        
        return jsonify({"status": "success", "message": "Connected successfully to database."})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400

@app.route('/api/generate_sql', methods=['POST'])
def generate_sql():
    if 'db_creds' not in session:
        return jsonify({"status": "error", "message": "No active database connection. Please connect first."}), 401

    if not client.api_key:
         return jsonify({"status": "error", "message": "OpenAI API Key is missing. Please set it in .env file."}), 500

    data = request.json
    prompt = data.get('prompt')
    if not prompt:
        return jsonify({"status": "error", "message": "Prompt is required."}), 400

    try:
        schema = get_database_schema(session['db_creds'])
        
        system_prompt = (
            "You are an expert SQL generator. Users will ask questions in plain English or voice commands. "
            "You must generate ONLY a valid SQL SELECT query that works with MySQL to answer the user's question, "
            "based on the following database schema.\n\n"
            f"SCHEMA:\n{schema}\n\n"
            "Return just the raw SQL query without any markdown formatting, backticks or explanations."
        )

        response = client.chat.completions.create(
            model="gpt-3.5-turbo", # default fast model
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt}
            ],
            temperature=0
        )
        
        sql = response.choices[0].message.content.strip()
        # Remove markdown if the model hallucinated it
        if sql.startswith("```sql"):
            sql = sql[6:]
        if sql.startswith("```"):
            sql = sql[3:]
        if sql.endswith("```"):
            sql = sql[:-3]
            
        sql = sql.strip()

        return jsonify({"status": "success", "sql": sql})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/api/execute_sql', methods=['POST'])
def execute_sql():
    if 'db_creds' not in session:
        return jsonify({"status": "error", "message": "No active database connection."}), 401
    
    data = request.json
    sql = data.get('sql')
    if not sql:
        return jsonify({"status": "error", "message": "SQL query is required."}), 400
        
    # Security note: In a real app we'd ONLY allow SELECT statements. 
    # Since this is a local personal tool, we strictly enforce it but simply using startswith check
    if not sql.strip().upper().startswith("SELECT"):
        return jsonify({"status": "error", "message": "Only SELECT queries are allowed for safety."}), 403

    try:
        connection = get_db_connection(session['db_creds'])
        with connection.cursor() as cursor:
            cursor.execute(sql)
            results = cursor.fetchall()
            # Fetch column headers from cursor description
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            
        connection.close()
        return jsonify({"status": "success", "columns": columns, "data": results})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400

if __name__ == '__main__':
    # Make sure src directory exists and we run from right place
    # Usually running python src/app.py handles this.
    app.run(debug=True, port=5000)
