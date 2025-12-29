from datetime import datetime
from .auth import get_sheets_service

def get_col_letter(n):
    """Converts 0-based column index to A1 letter (e.g., 0->A, 25->Z, 26->AA)."""
    string = ""
    n += 1
    while n > 0:
        n, remainder = divmod(n - 1, 26)
        string = chr(65 + remainder) + string
    return string

def is_column_protected(col_idx, protected_ranges):
    """
    Checks if a column index is protected based on the rules:
    - startColumnIndex exists
    - startRowIndex does NOT exist (implies full column)
    """
    for pr in protected_ranges:
        rng = pr.get('range', {})
        if 'startColumnIndex' in rng and 'startRowIndex' not in rng:
            start = rng.get('startColumnIndex', 0)
            end = rng.get('endColumnIndex', float('inf'))
            if start <= col_idx < end:
                return True
    return False

def analyze_table_structure(sheets_service, spreadsheet_id, sheet_name, protected_ranges=[]):
    """
    Dynamically finds the table structure and maps protection status.
    Returns dict with start_row, fields (rich metadata), col_start_index.
    """
    safe_sheet_name = sheet_name.replace("'", "''")
    range_name = f"'{safe_sheet_name}'!A1:Z50"
    
    try:
        result = sheets_service.spreadsheets().values().get(
            spreadsheetId=spreadsheet_id, range=range_name).execute()
        rows = result.get('values', [])
        
        for r_idx, row in enumerate(rows):
            if not row: continue
            
            for c_idx, cell_val in enumerate(row):
                val_upper = str(cell_val).strip().upper()
                # Check for standard 'NO' or synonyms
                possible_anchors = ['NO', 'NO.', 'S.NO', 'S.NO.', 'SL.NO', 'SL.NO.', 'NUMBER', '#', 'S NO', 'SL NO', 'NAME', 'CUSTOMER']
                
                if val_upper in possible_anchors:
                    fields = [] # List of {name, index, protected}
                    
                    start_scan_idx = c_idx
                    if val_upper in ['NAME', 'CUSTOMER'] and c_idx > 0:
                         # Check previous column
                         start_scan_idx = c_idx - 1
                    
                    current_headers = row[start_scan_idx:]
                    
                    for i, h in enumerate(current_headers):
                         val = str(h).strip()
                         if val == "": break
                         
                         global_col_idx = start_scan_idx + i
                         is_prot = is_column_protected(global_col_idx, protected_ranges)
                         
                         fields.append({
                             "name": val,
                             "index": i, # Relative index in the form
                             "global_index": global_col_idx,
                             "protected": is_prot
                         })
                    
                    return {
                        "start_row": r_idx + 2, # Data starts after header (0-idx + 1 + 1)
                        "fields": fields,
                        "header_row_index": r_idx + 1,
                        "col_start_index": c_idx
                    }

        print("Warning: Table header 'NO' not found. Defaulting.")
        return None
        
    except Exception as e:
        print(f"Error analyzing table structure: {e}")
        return None

def resolve_target_sheet(sheets_service, spreadsheet_id, tab_id=None):
    """
    Resolves the target sheet ID and name.
    If tab_id is provided, verifies it represents a valid sheet.
    Otherwise, defaults to the first sheet.
    Returns (sheet_id, sheet_name, protected_ranges)
    """
    try:
        # Fetch properties AND protectedRanges
        spreadsheet_info = sheets_service.spreadsheets().get(
            spreadsheetId=spreadsheet_id,
            fields="sheets(properties,protectedRanges)"
        ).execute()
        sheets_meta = spreadsheet_info.get('sheets', [])
    except Exception as e:
        print(f"Error fetching spreadsheet metadata: {e}")
        raise e

    target_sheet_id = None
    sheet_name = 'Sheet1' # Default fallback
    protected_ranges = []
    
    selected_sheet = None

    if tab_id:
        try:
            passed_gid = int(tab_id)
            for s in sheets_meta:
                 if s['properties']['sheetId'] == passed_gid:
                     selected_sheet = s
                     break
        except ValueError:
            pass
            
    if selected_sheet is None and sheets_meta:
        # Default to first sheet
        selected_sheet = sheets_meta[0]
        
    if selected_sheet:
        props = selected_sheet['properties']
        target_sheet_id = props['sheetId']
        sheet_name = props['title']
        protected_ranges = selected_sheet.get('protectedRanges', [])
    else:
        raise Exception("No sheets found in spreadsheet.")
        
    return target_sheet_id, sheet_name, protected_ranges

def get_spreadsheet_tabs(spreadsheet_id):
    """
    Returns a list of tabs (sheets) for the given spreadsheet.
    """
    sheets_service = get_sheets_service()
    try:
        spreadsheet_info = sheets_service.spreadsheets().get(
            spreadsheetId=spreadsheet_id,
            fields="sheets(properties)"
        ).execute()
        sheets = []
        for s in spreadsheet_info.get('sheets', []):
            props = s['properties']
            sheets.append({
                "sheetId": props['sheetId'],
                "title": props['title'],
                "index": props.get('index', 0)
            })
        return sheets
    except Exception as e:
        print(f"Error fetching tabs: {e}")
        return []

def get_sheet_structure(spreadsheet_id, tab_id=None):
    """
    Returns the structure (headers with protection status) of the specified sheet.
    """
    sheets_service = get_sheets_service()
    
    # 1. Resolve Target Sheet
    target_sheet_id, sheet_name, protected_ranges = resolve_target_sheet(sheets_service, spreadsheet_id, tab_id)
    
    # 2. Analyze Structure
    structure = analyze_table_structure(sheets_service, spreadsheet_id, sheet_name, protected_ranges)
    
    if structure:
        return {
            "fields": structure['fields'],
            "start_row": structure['start_row']
        }
    else:
        # No fallback, return empty structure (Frontend handles formatting)
        return {"fields": []}

def add_statement_record(data):
    print(f"--- ADD RECORD REQUEST RECEIVED ---")
    sheets_service = get_sheets_service()
    sheet_id = data.get('spreadsheet_id')
    if not sheet_id: raise ValueError("Spreadsheet ID is required.")
    
    # 1. Resolve Sheet
    target_sheet_id, sheet_name, protected_ranges = resolve_target_sheet(sheets_service, sheet_id, data.get('tab_id'))

    # 2. Dynamic Structure Analysis
    structure = analyze_table_structure(sheets_service, sheet_id, sheet_name, protected_ranges)
    
    if structure:
        start_row = structure['start_row']
        fields = structure['fields']
        col_start_index = structure['col_start_index']
        headers = [f['name'] for f in fields]
        print(f"Dynamic Structure: Start Row {start_row}, Cols: {headers}")
    else:
        # Fallback
        start_row = 18
        headers = ["NO", "NAME", "LOCATION", "F/S", "PER FLOOR", "TOTAL", "10%", "RECEIVED", "MODE PAY", "DATE", "REMARKS"]
        col_start_index = 0
        fields = [{"name": h, "index": i, "global_index": i, "protected": False} for i, h in enumerate(headers)]
        print("Using Fallback Structure")

    # 3. Read 'NO' Column for Insertion Logic
    col_letter = get_col_letter(col_start_index)
    safe_sheet_name = sheet_name.replace("'", "''")
    range_name = f"'{safe_sheet_name}'!{col_letter}{start_row}:{col_letter}"
    
    result = sheets_service.spreadsheets().values().get(
        spreadsheetId=sheet_id, range=range_name).execute()
    existing_no_values = result.get('values', [])
    
    # Define helper early
    def normalize_key(k):
        """Removes non-alphanumeric characters and lowercases."""
        return "".join(c.lower() for c in k if c.isalnum())
        
    def find_best_match_key(header, available_keys):
        """Finds the best key in available_keys matching the header."""
        for k in available_keys:
            if k.lower() == header.lower():
                return k
        h_norm = normalize_key(header)
        for k in available_keys:
            if normalize_key(k) == h_norm:
                return k
        overrides = {
            "10%": "ten_percent", "F/S": "fs", "PER FLOOR": "per_floor",
            "MODE PAY": "mode_pay", "NO": "no", "NO.": "no", "S.NO": "no", "NUMBER": "no"
        }
        if header.upper() in overrides:
             ov_key = overrides[header.upper()]
             if ov_key in available_keys:
                 return ov_key
        return None

    data_keys = list(data.keys())
    
    no_header_synonyms = ["NO", "NO.", "S.NO", "S.NO.", "NUMBER", "#", "SL.NO"]
    target_no = None
    
    for syn in no_header_synonyms:
        matched = find_best_match_key(syn, data_keys)
        if matched and data.get(matched):
             target_no = data.get(matched)
             break
             
    print(f"DEBUG: target_no extracted: '{target_no}' (from available keys: {data_keys})")
    
    insertion_row_index = -1
    current_row_base = start_row
    
    last_valid_idx = -1
    for i, row in enumerate(existing_no_values):
        if row:
            try:
                val_str = str(row[0]).strip()
                if val_str:
                     _ = int(float(val_str))
                     last_valid_idx = i
            except ValueError: 
                continue

    if target_no and str(target_no).strip():
        # Insert Mode
        print(f"DEBUG: Insert mode. Target: {target_no}")
        for i, row in enumerate(existing_no_values):
            if not row: continue
            try:
                val = int(float(str(row[0]).strip()))
                if val >= int(target_no):
                    insertion_row_index = current_row_base + i
                    print(f"DEBUG: Found insertion point at index {i}, val {val} >= {target_no}")
                    break
            except ValueError: continue
        
        if insertion_row_index == -1:
            insertion_row_index = current_row_base + last_valid_idx + 1
            print(f"DEBUG: Target > Max. Appending at Table End (Idx {last_valid_idx} + 1)")
    else:
        # Append Mode
        print("DEBUG: Append mode (Auto NO)")
        if last_valid_idx != -1:
             insertion_row_index = current_row_base + last_valid_idx + 1
        else:
             insertion_row_index = current_row_base + len(existing_no_values)
             if last_valid_idx == -1 and len(existing_no_values) > 0:
                 insertion_row_index = current_row_base 
        print(f"DEBUG: Calculated Insertion Row Index: {insertion_row_index}")

    # 4. Smart Map Data to Columns
    if headers:
        headers_to_process = headers[1:]
        write_col_start_index = col_start_index + 1
    else:
        headers_to_process = []
        write_col_start_index = col_start_index

    # --- REFACTOR TO USE VALUES().BATCHUPDATE (USER_ENTERED) ---
    data_write_chunks = [] 
    
    current_chunk_start_col = -1
    current_chunk_values = []
    
    for i, h in enumerate(headers_to_process):
        clean_h = str(h).strip()
        current_col_idx = write_col_start_index + i
        
        is_prot = is_column_protected(current_col_idx, protected_ranges)
        
        if is_prot:
             if current_chunk_values:
                 start_col = get_col_letter(current_chunk_start_col)
                 end_col_idx = current_chunk_start_col + len(current_chunk_values) - 1
                 end_col = get_col_letter(end_col_idx)
                 rng = f"'{safe_sheet_name}'!{start_col}{insertion_row_index}:{end_col}{insertion_row_index}"
                 data_write_chunks.append({"range": rng, "values": [current_chunk_values]})
                 current_chunk_values = []
                 current_chunk_start_col = -1
             continue
             
        if current_chunk_start_col == -1:
            current_chunk_start_col = current_col_idx
            
        matched_key = find_best_match_key(clean_h, data_keys)
        val = data.get(matched_key) if matched_key else ""
        val_str = str(val).strip() if val is not None else ""
        
        final_val = val_str
        
        clean_upper_h = clean_h.upper().replace('_', ' ').replace('-', ' ').replace('.', ' ')
        header_words = clean_upper_h.split()
        is_date = "DATE" in header_words
        
        if is_date and val_str:
            # Send format DD/MM/YYYY. USER_ENTERED handles parsing.
             try:
                  dt_obj = datetime.strptime(val_str, "%Y-%m-%d")
                  final_val = dt_obj.strftime("%d/%m/%Y")
             except ValueError:
                  final_val = val_str
        elif val_str:
             # Check if numeric string that should stay string (Leading Zero)
             if val_str.startswith("0") and len(val_str) > 1 and "." not in val_str:
                  final_val = f"'{val_str}"
             # Else send as is (Number or String)

        current_chunk_values.append(final_val)

    if current_chunk_values:
         start_col = get_col_letter(current_chunk_start_col)
         end_col_idx = current_chunk_start_col + len(current_chunk_values) - 1
         end_col = get_col_letter(end_col_idx)
         rng = f"'{safe_sheet_name}'!{start_col}{insertion_row_index}:{end_col}{insertion_row_index}"
         data_write_chunks.append({"range": rng, "values": [current_chunk_values]})

    # 5. Execute Update
    grid_index = insertion_row_index - 1
    api_data_start_row = start_row - 1
    
    if grid_index > api_data_start_row:
        source_row_index = grid_index - 1
    else:
        source_row_index = grid_index + 1
        
    structural_requests = [
        {
            "insertDimension": {
                "range": {"sheetId": target_sheet_id, "dimension": "ROWS", "startIndex": grid_index, "endIndex": grid_index + 1},
                "inheritFromBefore": (grid_index > api_data_start_row) 
            }
        },
        {
            "copyPaste": {
                "source": {
                    "sheetId": target_sheet_id,
                    "startRowIndex": source_row_index,
                    "endRowIndex": source_row_index + 1,
                },
                "destination": {
                    "sheetId": target_sheet_id,
                    "startRowIndex": grid_index,
                    "endRowIndex": grid_index + 1,
                },
                "pasteType": "PASTE_NORMAL",
                "pasteOrientation": "NORMAL"
            }
        }
    ]
    
    try:
        sheets_service.spreadsheets().batchUpdate(spreadsheetId=sheet_id, body={"requests": structural_requests}).execute()
        
        if data_write_chunks:
             sheets_service.spreadsheets().values().batchUpdate(
                 spreadsheetId=sheet_id,
                 body={
                     "valueInputOption": "USER_ENTERED",
                     "data": data_write_chunks
                 }
             ).execute()
        return {"status": "success", "row": insertion_row_index, "data": data}
        
    except Exception as e:
        error_msg = str(e)
        if "protected cell" in error_msg.lower() or "protected object" in error_msg.lower():
            print(f"WARNING: Protected Sheet blocked INSERTION ({error_msg}). Fallback to APPEND mode not fully implemented for USER_ENTERED refactor.")
            raise e
        else:
            raise e

def get_sheet_rows(spreadsheet_id, tab_id=None):
    """
    Returns the rows of the specified sheet.
    """
    sheets_service = get_sheets_service()
    
    # 1. Resolve Target Sheet
    target_sheet_id, sheet_name, protected_ranges = resolve_target_sheet(sheets_service, spreadsheet_id, tab_id)
    
    # 2. Analyze Structure
    structure = analyze_table_structure(sheets_service, spreadsheet_id, sheet_name, protected_ranges)
    
    if not structure:
        return {"headers": [], "rows": []}
        
    start_row = structure['start_row'] # 1-based, data starts here
    fields = structure['fields']
    
    safe_sheet_name = sheet_name.replace("'", "''")
    # Fetch all data from start_row
    range_name = f"'{safe_sheet_name}'!A{start_row}:Z"
    
    try:
        result = sheets_service.spreadsheets().values().get(
            spreadsheetId=spreadsheet_id, range=range_name).execute()
        values = result.get('values', [])
        
        rows = []
        for i, row in enumerate(values):
            row_data = {}
            has_data = False
            for f in fields:
                target_idx = structure['col_start_index'] + f['index']
                val = ""
                if target_idx < len(row):
                    val = row[target_idx]
                    if str(val).strip(): has_data = True
                    
                row_data[f['name']] = val
                
            if has_data:
                rows.append({
                    "row_index": start_row + i, # 1-based physical row index
                    "data": row_data
                })
                
        return {
            "fields": fields,
            "rows": rows
        }

    except Exception as e:
        print(f"Error fetching rows: {e}")
        raise e


def update_sheet_row(data):
    """
    Updates a specific row in the sheet using USER_ENTERED logic.
    """
    print(f"--- UPDATE RECORD REQUEST RECEIVED ---")
    sheets_service = get_sheets_service()
    sheet_id = data.get('spreadsheet_id')
    row_index = data.get('row_index')
    
    if not sheet_id: raise ValueError("Spreadsheet ID is required.")
    if not row_index: raise ValueError("Row Index is required.")
    
    # 1. Resolve Sheet
    target_sheet_id, sheet_name, protected_ranges = resolve_target_sheet(sheets_service, sheet_id, data.get('tab_id'))

    # 2. Dynamic Structure Analysis
    structure = analyze_table_structure(sheets_service, sheet_id, sheet_name, protected_ranges)
    
    if not structure:
        raise ValueError("Could not analyze table structure for update.")
        
    col_start_index = structure['col_start_index']
    fields = structure['fields']
    
    update_data = data.get('data', {})
    safe_sheet_name = sheet_name.replace("'", "''")
    
    data_write_chunks = []
    current_chunk_start_col = -1
    current_chunk_values = []
    
    # Iterate all fields to maintain row structure
    for f in fields:
        field_name = f['name']
        col_idx = structure['col_start_index'] + f['index'] 
        
        if is_column_protected(col_idx, protected_ranges):
            # Flush chunk
            if current_chunk_values:
                 start_col = get_col_letter(current_chunk_start_col)
                 end_col_idx = current_chunk_start_col + len(current_chunk_values) - 1
                 end_col = get_col_letter(end_col_idx)
                 rng = f"'{safe_sheet_name}'!{start_col}{row_index}:{end_col}{row_index}"
                 data_write_chunks.append({"range": rng, "values": [current_chunk_values]})
                 current_chunk_values = []
                 current_chunk_start_col = -1
            continue
            
        if field_name in update_data:
            if current_chunk_start_col == -1:
                current_chunk_start_col = col_idx
                
            val = update_data[field_name]
            val_str = str(val).strip() if val is not None else ""
            final_val = val_str
            
            # Formatting logic matching add_statement_record
            if "DATE" in field_name.upper() and val_str:
                 try:
                      dt_obj = datetime.strptime(val_str, "%Y-%m-%d")
                      final_val = dt_obj.strftime("%d/%m/%Y")
                 except ValueError: pass
            elif val_str:
                 if val_str.startswith("0") and len(val_str) > 1 and "." not in val_str:
                      final_val = f"'{val_str}"
            
            # Since we iterate all fields, but update_data might be partial...
            # If we are building a chunk, we must provide values for all columns in the chunk.
            # But the 'update_data' might only have modified fields.
            # For correctness in 'update_sheet_row', we should only update provided fields.
            # So if we hit a field NOT in update_data, we should break the chunk?
            # Yes, to avoid overwriting existing data with empty strings.
            
            current_chunk_values.append(final_val)
            
        else:
             # Field not in update_data. Break chunk.
             if current_chunk_values:
                 start_col = get_col_letter(current_chunk_start_col)
                 end_col_idx = current_chunk_start_col + len(current_chunk_values) - 1
                 end_col = get_col_letter(end_col_idx)
                 rng = f"'{safe_sheet_name}'!{start_col}{row_index}:{end_col}{row_index}"
                 data_write_chunks.append({"range": rng, "values": [current_chunk_values]})
                 current_chunk_values = []
                 current_chunk_start_col = -1

    # Flush final
    if current_chunk_values:
         start_col = get_col_letter(current_chunk_start_col)
         end_col_idx = current_chunk_start_col + len(current_chunk_values) - 1
         end_col = get_col_letter(end_col_idx)
         rng = f"'{safe_sheet_name}'!{start_col}{row_index}:{end_col}{row_index}"
         data_write_chunks.append({"range": rng, "values": [current_chunk_values]})

    if not data_write_chunks:
        return {"status": "no_changes", "message": "No valid fields to update."}

    try:
        sheets_service.spreadsheets().values().batchUpdate(
             spreadsheetId=sheet_id,
             body={
                 "valueInputOption": "USER_ENTERED",
                 "data": data_write_chunks
             }
        ).execute()
        return {"status": "success", "row_index": row_index}
    except Exception as e:
        print(f"Error updating row: {e}")
        raise e
