# TalkToDB GenAI Walkthrough

![img.png](img.png)
## What Was Accomplished
![img_1.png](img_1.png)
The project has been successfully set up with a sleek, modern UI and a robust Python/Flask backend.

1. **Project Environment Setting:**
   - Saved requirements such as `openai`, `pymysql`, `python-dotenv`, and `Flask` into [requirements.txt](file:///f:/AI/TalkToDB_GenAI/requirements.txt). (Upgraded `openai` and `httpx` automatically to fix proxy argument crashes).
   - Created [.env](file:///f:/AI/TalkToDB_GenAI/.env) file template to store the API key securely.

2. **Flask Backend API ([src/app.py](file:///f:/AI/TalkToDB_GenAI/src/app.py)):**
   - Configured app endpoints.
   - `/api/connect`: Tests the MySQL database credentials and saves them into the user's session.
   - `/api/generate_sql`: Retrieves the current database schema mapping, passes it along with the user prompt to OpenAI's Text-to-SQL functionality to generate safe `SELECT` SQL queries.
   - `/api/execute_sql`: Safely executes the generated SQL script directly onto the given connection database and formats the results for tabular front-end display. 
   - Uses `send_from_directory` internally to serve frontend assets from the `ui/` directory.

3. **Dynamic Frontend Interface (`ui/`):**
   - Created a "Premium" styled Dark UI combining **glassmorphism**, floating subtle animations, and smooth CSS-based interactions ([style.css](file:///f:/AI/TalkToDB_GenAI/ui/style.css)).
   - Integrated the **Web Speech API** natively via JavaScript ([script.js](file:///f:/AI/TalkToDB_GenAI/ui/script.js)) to capture real-time audio from the browser, avoiding the need for heavyweight OS audio binaries or third-party audio packages.
   - Included fully interactive workflows to map connection events, recording toggles, API submission spinners, and dynamic grid rendering.

## How to use Context
Your Flask app is currently running live in the background on your system!

1. Update your [f:\AI\TalkToDB_GenAI\.env](file:///f:/AI/TalkToDB_GenAI/.env) file with your `OPENAI_API_KEY`.
2. Open your web browser and go to `http://localhost:5000`.
3. Fill out the "Database Connection" sidebar with your local MySQL credentials. E.g. (Host: localhost, Username: root, etc.), and click "Connect Db".
4. Click on the 🎤 microphone button and dictate a prompt such as: *"Show me the top 10 rows from the users table"*.
5. Click **Generate SQL** to prompt the GenAI pipeline.
6. Verify the SQL Output and click **▶ Run Query** to render the Database Results dynamically in the browser table!
