# Run and deploy your Auto Forensic app

This contains everything you need to run your app locally.

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to the API key configured for the Proprietary AI Engine route
3. Run the app:
   `npm run dev`

## Production AI configuration

The Android/TWA web client calls `/api/diagnose`; it does not use a bundled Gemini key. Set `GEMINI_API_KEY` in the deployed API/server environment (for example, the hosting provider's environment settings). A local `.env` file is ignored by Git and is not included in Android or production deployments.
