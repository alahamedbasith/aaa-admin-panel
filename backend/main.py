from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from .services import list_mechanical_files, download_file, get_spreadsheet_tabs, add_statement_record, get_sheet_structure, get_sheet_rows, update_sheet_row
import os
from typing import Optional, Dict, Any

app = FastAPI()

# Configure CORS to allow requests from the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Vite default port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

@app.get("/api/mechanical/files")
async def get_mechanical_files():
    try:
        files = list_mechanical_files()
        return files
    except Exception as e:
        # Log the error for debugging
        print(f"Error fetching files: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/mechanical/tabs/{file_id}")
async def get_tabs(file_id: str):
    try:
        tabs = get_spreadsheet_tabs(file_id)
        return tabs
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/mechanical/structure/{file_id}")
async def get_structure(file_id: str, tab_id: Optional[str] = None):
    try:
        structure = get_sheet_structure(file_id, tab_id)
        return structure
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/mechanical/rows/{file_id}")
async def get_rows(file_id: str, tab_id: Optional[str] = None):
    try:
        data = get_sheet_rows(file_id, tab_id)
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/mechanical/record")
async def update_mechanical_record(record: Dict[str, Any]):
    try:
        result = update_sheet_row(record)
        return result
    except Exception as e:
        print(f"Error updating record: {e}")
        raise HTTPException(status_code=500, detail=str(e))



@app.post("/api/mechanical/record")
async def create_mechanical_record(record: Dict[str, Any]):
    try:
        # We now accept a raw dictionary because fields are dynamic
        result = add_statement_record(record)
        return result
    except Exception as e:
        print(f"Error creating record: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/mechanical/download/{file_id}")
async def download_mechanical_file(file_id: str):
    try:
        file_stream, name, mime_type = download_file(file_id)
        
        # Determine content disposition
        # Use 'attachment' to force download
        content_disposition = f'attachment; filename="{name}"'
        
        return StreamingResponse(
            file_stream, 
            media_type=mime_type,
            headers={"Content-Disposition": content_disposition}
        )
    except Exception as e:
        print(f"Error downloading file: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
