# Backend Setup Guide

This backend service connects your React Admin Panel to Google Drive.

## Prerequisites

1.  **Python 3.8+** installed.
2.  **Google Cloud Project** with **Google Drive API** enabled.
3.  **Service Account** created in that project.

## Setup Steps

### 1. Credentials
1.  Download your Service Account Key (JSON file) from Google Cloud Console.
2.  Rename the file to `service_account.json`.
3.  Move it into this `backend/` folder.
    - Path should be: `backend/service_account.json`

### 2. Google Drive Access
1.  Go to your Google Drive.
2.  Right-click the folder you want to use (e.g., "Mechanical Files").
3.  Select **Share**.
4.  Paste your **Service Account Email** (e.g., `my-app@project-id.iam.gserviceaccount.com`).
5.  Give it **Viewer** permission.
6.  Copy the **Folder ID** from the URL bar (it's the long string of characters at the end).

### 3. Configuration
1.  Open `backend/drive_service.py`.
2.  Find line 12:
    ```python
    MECHANICAL_FOLDER_ID = 'YOUR_MECHANICAL_FOLDER_ID'
    ```
3.  Replace `'YOUR_MECHANICAL_FOLDER_ID'` with your actual Folder ID.

### 4. Installation & Running
1.  Open a terminal in the root `aaa-admin-panel` directory.
2.  Activate the virtual environment:
    ```powershell
    # Windows
    .\venv\Scripts\activate
    ```
3.  Install dependencies (if you haven't yet):
    ```powershell
    pip install -r backend/requirements.txt
    ```
4.  Start the server:
    ```powershell
    python backend/main.py
    ```

The server will start on `http://0.0.0.0:8000`. Your frontend will now automatically talk to it!
