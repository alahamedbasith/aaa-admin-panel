# Deployment Guide for Vercel

This project is configured for deployment on Vercel, combining the React frontend (Vite) and Python FastAPI backend.

## Prerequisites

1.  **Vercel Account**: [Sign up here](https://vercel.com/signup).
2.  **GitHub Repository**: Ensure your code is pushed to GitHub.

## Step-by-Step Deployment

1.  **Import Project**:
    *   Go to your Vercel Dashboard.
    *   Click **"Add New..."** -> **"Project"**.
    *   Import your GitHub repository.

2.  **Configure Project**:
    *   **Framework Preset**: Select `Vite` (Vercel usually detects this automatically).
    *   **Root Directory**: Leave as `./`.

3.  **Environment Variables (CRITICAL)**:
    *   Expand the **"Environment Variables"** section.
    *   You must add your Google Service Account credentials here so the backend works in the cloud.
    *   **Key**: `GOOGLE_SERVICE_ACCOUNT_JSON`
    *   **Value**: Copy the **entire content** of your local `backend/credentials.json` file.
        *   *Tip*: You can minify it (remove newlines) to make it easier to paste, but Vercel handles standard JSON text too.

4.  **Deploy**:
    *   Click **"Deploy"**.
    *   Wait for the build to complete.

## Post-Deployment Verification

*   Visit the deployment URL (e.g., `https://your-project.vercel.app`).
*   Check if the dashboard loads.
*   The backend functionality (Mechanical files, adding records) is available at `/api/...`.
*   If you see "Connecting to Backend Server..." indefinitely, check the Vercel **Function Logs** for any errors.

## Local Development (Updated)

I have updated the configuration to make local development smoother:

*   **Frontend**: `npm run dev` now includes a proxy. It redirects `/api` requests to your local backend.
*   **Backend**: Run the backend as usual:
    ```bash
    uvicorn backend.main:app --reload
    ```
*   **Access**: Open `http://localhost:5173`. You no longer need to worry about `localhost:8000` in your frontend code.
