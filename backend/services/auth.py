import os
from google.oauth2 import service_account
from googleapiclient.discovery import build

import json

# Configuration
SERVICE_ACCOUNT_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'credentials.json')

# Scopes required by the API
SCOPES = [
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/spreadsheets'
]

def get_creds():
    if "GOOGLE_SERVICE_ACCOUNT_JSON" in os.environ:
        try:
            service_account_info = json.loads(os.environ["GOOGLE_SERVICE_ACCOUNT_JSON"])
            return service_account.Credentials.from_service_account_info(service_account_info, scopes=SCOPES)
        except json.JSONDecodeError as e:
            raise ValueError(f"Invalid JSON in GOOGLE_SERVICE_ACCOUNT_JSON: {e}")

    if not os.path.exists(SERVICE_ACCOUNT_FILE):
        raise FileNotFoundError(f"Service account file not found at: {SERVICE_ACCOUNT_FILE}")
    return service_account.Credentials.from_service_account_file(SERVICE_ACCOUNT_FILE, scopes=SCOPES)

def get_drive_service():
    """Authenticates and returns the Google Drive service."""
    creds = get_creds()
    return build('drive', 'v3', credentials=creds)

def get_sheets_service():
    """Authenticates and returns the Google Sheets service."""
    creds = get_creds()
    return build('sheets', 'v4', credentials=creds)
