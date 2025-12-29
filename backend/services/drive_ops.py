import io
from googleapiclient.http import MediaIoBaseDownload
from .auth import get_drive_service

# HARDCODED FOLDER ID (User to replace)
MECHANICAL_FOLDER_ID = '1JFjeyzGWKXX3pSJwM0Q7tdovsHIvLRYa'

def get_mock_files():
    """Returns mock data for demonstration."""
    return [
        {
            'id': 'mock_py_1',
            'name': '[PYTHON_BACKEND] Systems.pdf',
            'mimeType': 'application/pdf',
            'webViewLink': '#',
            'size': '3145728',
            'createdTime': '2024-03-20T10:00:00Z'
        }
    ]

def list_mechanical_files():
    """Lists files from the specified specific Mechanical folder."""
    try:
        service = get_drive_service()
        query = f"'{MECHANICAL_FOLDER_ID}' in parents and trashed = false"
        results = service.files().list(
            q=query,
            pageSize=50,
            fields="nextPageToken, files(id, name, mimeType, webViewLink, iconLink, size, createdTime)",
            orderBy="createdTime desc"
        ).execute()
        return results.get('files', [])
    except FileNotFoundError:
        # If credentials missing, fallback to mock so frontend doesn't break during setup
        print("Credentials file not found, returning mock data.")
        return get_mock_files()
    except Exception as e:
        print(f"An error occurred (likely network or API issue): {e}")
        print("Falling back to mock data due to error.")
        return get_mock_files()

def download_file(file_id):
    """Downloads a file. Exports Google Docs to PDF."""
    service = get_drive_service()
    try:
        # Get file metadata to check mimeType
        file_metadata = service.files().get(fileId=file_id).execute()
        mime_type = file_metadata.get('mimeType')
        name = file_metadata.get('name')

        request = None
        if mime_type == 'application/vnd.google-apps.spreadsheet':
            request = service.files().export_media(fileId=file_id, mimeType='application/pdf')
            name += '.pdf'
        elif mime_type == 'application/vnd.google-apps.document':
            request = service.files().export_media(fileId=file_id, mimeType='application/pdf')
            name += '.pdf'
        elif mime_type == 'application/vnd.google-apps.presentation':
            request = service.files().export_media(fileId=file_id, mimeType='application/pdf')
            name += '.pdf'
        elif mime_type == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
            request = service.files().get_media(fileId=file_id)
        else:
            request = service.files().get_media(fileId=file_id)

        file_stream = io.BytesIO()
        downloader = MediaIoBaseDownload(file_stream, request)
        done = False
        while done is False:
            status, done = downloader.next_chunk()

        file_stream.seek(0)
        return file_stream, name, mime_type
    except Exception as e:
        print(f"Error downloading file: {e}")
        raise e
