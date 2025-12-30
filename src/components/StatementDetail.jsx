import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import CustomAlert from './CustomAlert';

const StatementDetail = ({ category, onBack }) => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [editingItem, setEditingItem] = useState(null); // State for the item being edited
    const [availableTabs, setAvailableTabs] = useState([]); // State for tabs in the selected sheet
    const [selectedTabId, setSelectedTabId] = useState(''); // State for selected tab ID
    const [formFields, setFormFields] = useState([]); // State for dynamic form fields
    const [alertConfig, setAlertConfig] = useState({ isOpen: false, message: '', type: 'info' });
    const [submitting, setSubmitting] = useState(false);
    const [downloadingFileId, setDownloadingFileId] = useState(null);

    const handleAlertClose = () => {
        setAlertConfig({ ...alertConfig, isOpen: false });
    };



    const getOtherCategoryData = (cat) => {
        switch (cat) {
            case 'Electrical':
                return [
                    { id: 1, date: '2024-03-12', desc: 'Main Switchboard Upgrade', amount: '$3,500', status: 'In Progress' },
                    { id: 2, date: '2024-03-01', desc: 'Wiring Repair - Sector B', amount: '$450', status: 'Completed' },
                    { id: 3, date: '2024-02-20', desc: 'Generator Fuel Top-up', amount: '$200', status: 'Completed' },
                ];
            case 'Other':
                return [
                    { id: 1, date: '2024-03-11', desc: 'Office Stationery Supply', amount: '$150', status: 'Completed' },
                    { id: 2, date: '2024-03-08', desc: 'Staff Uniform Procurement', amount: '$1,200', status: 'Approved' },
                    { id: 3, date: '2024-02-25', desc: 'Site Cleaning Service', amount: '$300', status: 'Completed' },
                ];
            default:
                return [];
        }
    };

    // Effect to fetch Structure when Tab changes
    useEffect(() => {
        if (editingItem && editingItem.id && selectedTabId) {
            const fetchStructure = async () => {
                try {
                    // Cache busting to ensure we get fresh protection status
                    const response = await fetch(`/api/mechanical/structure/${editingItem.id}?tab_id=${selectedTabId}&_t=${Date.now()}`);
                    if (response.ok) {
                        const data = await response.json();
                        // Prefer 'fields' (objects) over 'headers' (strings)
                        // Normalize to objects: { name: "...", protected: boolean }
                        let rawFields = data.fields || data.headers || [];
                        const normalizedFields = rawFields.map(f => {
                            if (typeof f === 'string') return { name: f, protected: false };
                            return f;
                        });
                        console.log("Fetched structure:", normalizedFields);
                        setFormFields(normalizedFields);
                    }
                } catch (error) {
                    console.error("Error fetching structure:", error);
                }
            };
            fetchStructure();
        }
    }, [editingItem, selectedTabId]);



    useEffect(() => {
        if (editingItem && editingItem.isAddMode && editingItem.id) {
            // Fetch tabs for the selected spreadsheet
            const fetchTabs = async () => {
                try {
                    const response = await fetch(`/api/mechanical/tabs/${editingItem.id}`);
                    if (response.ok) {
                        const tabs = await response.json();
                        setAvailableTabs(tabs);

                        // Smart Selection: 
                        // 1. If we have a tabId from the URL (editingItem.tabId), try to use it.
                        // 2. Otherwise default to the first tab.
                        let targetTabId = '';

                        if (editingItem.tabId) {
                            const match = tabs.find(t => String(t.sheetId) === String(editingItem.tabId));
                            if (match) {
                                targetTabId = match.sheetId;
                            }
                        }

                        // Fallback to first tab if no match or no specific tab requested
                        if (!targetTabId && tabs.length > 0) {
                            targetTabId = tabs[0].sheetId;
                        }

                        setSelectedTabId(targetTabId);

                    } else {
                        console.error("Failed to fetch tabs");
                        setAvailableTabs([]);
                    }
                } catch (error) {
                    console.error("Error fetching tabs:", error);
                }
            };
            fetchTabs();
        } else {
            // Reset when modal closes or changes
            setAvailableTabs([]);
            setSelectedTabId('');
            setFormFields([]);
        }
    }, [editingItem]);

    useEffect(() => {
        const loadData = async () => {
            if (category === 'Mechanical' || category === 'Mech and Elec Statements') {
                setLoading(true);
                try {
                    // Fetch directly from our local Python Backend
                    const response = await fetch('/api/mechanical/files');

                    if (!response.ok) {
                        throw new Error('Failed to connect to Python backend');
                    }

                    const files = await response.json();
                    setItems(files);
                    setError(null);
                } catch (err) {
                    console.error("Error loading files:", err);
                    setError("Could not load from Python backend. Make sure 'main.py' is running.");
                    setItems([]);
                } finally {
                    setLoading(false);
                }
            } else {
                setItems(getOtherCategoryData(category));
            }
        };

        loadData();
    }, [category]);

    const handleDownload = async (file) => {
        setDownloadingFileId(file.id);
        try {
            const response = await fetch(`/api/mechanical/download/${file.id}`);
            if (!response.ok) throw new Error('Download failed');

            // Extract filename from Content-Disposition header
            const contentDisposition = response.headers.get('Content-Disposition');
            let filename = file.name;

            if (contentDisposition) {
                const match = contentDisposition.match(/filename="?([^"]+)"?/);
                if (match && match[1]) {
                    filename = match[1];
                }
            }

            // Fallback: If filename doesn't have an extension and it's a Google Doc type, append .pdf
            if (!filename.includes('.')) {
                if (file.mimeType === 'application/vnd.google-apps.spreadsheet' ||
                    file.mimeType === 'application/vnd.google-apps.document' ||
                    file.mimeType === 'application/vnd.google-apps.presentation') {
                    filename += '.pdf';
                }
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Download failed:", error);
            setAlertConfig({ isOpen: true, message: "Failed to trigger download.", type: 'error' });
        } finally {
            setDownloadingFileId(null);
        }
    };

    // Handlers for File Actions
    const handleAdd = (file) => {
        if (file.mimeType !== 'application/vnd.google-apps.spreadsheet') {
            setAlertConfig({ isOpen: true, message: "You can only add records to Google Sheets.", type: 'info' });
            return;
        }

        // Try to extract GID (Tab ID) from the link
        let tabId = null;
        if (file.webViewLink) {
            const match = file.webViewLink.match(/[?&]gid=(\d+)/);
            if (match) {
                tabId = match[1];
            }
        }

        // Use the file name as the default Name for the record
        // Use file.id as the target spreadsheet
        setEditingItem({ isAddMode: true, name: file.name, id: file.id, tabId: tabId });
    };

    const handleEdit = () => {
        setAlertConfig({ isOpen: true, message: "Currently in development", type: 'info' });
    };

    const closeEditModal = () => {
        setEditingItem(null);
    };

    const isFilesView = category === 'Mechanical' || category === 'Mech and Elec Statements';

    return (
        <div className="dashboard-page">
            <div className="dashboard-container">
                <div className="dashboard-header" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <button
                        onClick={onBack}
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#6366f1'
                        }}
                    >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="19" y1="12" x2="5" y2="12"></line>
                            <polyline points="12 19 5 12 12 5"></polyline>
                        </svg>
                    </button>
                    <div>
                        <h1>{category} {isFilesView ? 'Files' : 'Statements'}</h1>
                        <p>{isFilesView ? 'Documents from AAA Repository.' : 'Recent transactions and reports.'}</p>
                    </div>
                </div>

                <div style={{ background: 'white', borderRadius: '20px', padding: '2rem', border: '1px solid #e2e8f0' }}>
                    {loading ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                            <p>Connecting to Backend Server...</p>
                        </div>
                    ) : error ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
                            <p>{error}</p>
                            <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', color: '#64748b' }}>Run: python backend/main.py</p>
                        </div>
                    ) : (
                        <>
                            {/* Row Table View */}
                            {/* Row Table View Removed */}

                            {/* Original File/Statement Table */}
                            {!loading && !error && (
                                <table className="responsive-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '2px solid #f1f5f9' }}>
                                            {isFilesView ? (
                                                <>
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>File Name</th>
                                                    {/* Removed Type Column */}
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>Size</th>
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>Actions</th>
                                                </>
                                            ) : (
                                                <>
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>Date</th>
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>Description</th>
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>Amount</th>
                                                    <th style={{ padding: '1rem', color: '#64748b', fontWeight: '600', fontSize: '0.9rem' }}>Status</th>
                                                </>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((item) => (
                                            <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                {isFilesView ? (
                                                    <>
                                                        <td data-label="File Name" style={{ padding: '1rem', color: '#1e293b', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#6366f1' }}>
                                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                                                <polyline points="14 2 14 8 20 8"></polyline>
                                                            </svg>
                                                            {item.name}
                                                        </td>
                                                        {/* Removed Type Cell */}
                                                        <td data-label="Size" style={{ padding: '1rem', color: '#64748b', fontSize: '0.9rem' }}>
                                                            {item.size ? (parseInt(item.size) / 1024).toFixed(0) + ' KB' : '-'}
                                                        </td>
                                                        <td data-label="Actions" style={{ padding: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                            <button
                                                                onClick={() => handleDownload(item)}
                                                                disabled={downloadingFileId === item.id}
                                                                style={{
                                                                    padding: '0.25rem 0.75rem',
                                                                    borderRadius: '6px',
                                                                    fontSize: '0.85rem',
                                                                    fontWeight: '500',
                                                                    background: '#e0e7ff',
                                                                    color: '#3730a3',
                                                                    border: 'none',
                                                                    cursor: downloadingFileId === item.id ? 'not-allowed' : 'pointer',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '0.25rem',
                                                                    opacity: downloadingFileId === item.id ? 0.7 : 1
                                                                }}
                                                            >
                                                                {downloadingFileId === item.id ? (
                                                                    <>
                                                                        <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" strokeOpacity="0.25"></circle>
                                                                            <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                                        </svg>
                                                                        Downloading...
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                                                            <polyline points="7 10 12 15 17 10"></polyline>
                                                                            <line x1="12" y1="15" x2="12" y2="3"></line>
                                                                        </svg>
                                                                        Download
                                                                    </>
                                                                )}
                                                            </button>
                                                            <button
                                                                onClick={() => handleEdit(item)}
                                                                style={{
                                                                    padding: '0.25rem 0.75rem',
                                                                    borderRadius: '6px',
                                                                    fontSize: '0.85rem',
                                                                    fontWeight: '500',
                                                                    background: '#f1f5f9',
                                                                    color: '#475569',
                                                                    border: 'none',
                                                                    cursor: 'pointer',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '0.25rem'
                                                                }}
                                                            >
                                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                                </svg>
                                                                Edit
                                                            </button>
                                                            <button
                                                                onClick={() => handleAdd(item)}
                                                                style={{
                                                                    padding: '0.25rem 0.75rem',
                                                                    borderRadius: '6px',
                                                                    fontSize: '0.85rem',
                                                                    fontWeight: '500',
                                                                    background: '#dcfce7',
                                                                    color: '#166534',
                                                                    border: 'none',
                                                                    cursor: 'pointer',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '0.25rem'
                                                                }}
                                                            >
                                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                    <line x1="12" y1="5" x2="12" y2="19"></line>
                                                                    <line x1="5" y1="12" x2="19" y2="12"></line>
                                                                </svg>
                                                                Add
                                                            </button>
                                                        </td>
                                                    </>
                                                ) : (
                                                    <>
                                                        <td data-label="Date" style={{ padding: '1rem', color: '#1e293b' }}>{item.date}</td>
                                                        <td data-label="Description" style={{ padding: '1rem', color: '#1e293b', fontWeight: '500' }}>{item.desc}</td>
                                                        <td data-label="Amount" style={{ padding: '1rem', color: '#1e293b' }}>{item.amount}</td>
                                                        <td data-label="Status" style={{ padding: '1rem' }}>
                                                            <span style={{
                                                                padding: '0.25rem 0.75rem',
                                                                borderRadius: '999px',
                                                                fontSize: '0.85rem',
                                                                fontWeight: '500',
                                                                background: item.status === 'Completed' ? '#dcfce7' : item.status === 'Pending' ? '#fef9c3' : '#e0e7ff',
                                                                color: item.status === 'Completed' ? '#166534' : item.status === 'Pending' ? '#854d0e' : '#3730a3'
                                                            }}>
                                                                {item.status}
                                                            </span>
                                                        </td>
                                                    </>
                                                )}
                                            </tr>
                                        ))}
                                        {items.length === 0 && (
                                            <tr>
                                                <td colSpan={isFilesView ? 3 : 4} style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                                                    No {isFilesView ? 'files' : 'records'} found.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            )}
                        </>
                    )}
                </div>

                {/* Add Record Modal */}
                {editingItem && (editingItem.isAddMode ? (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000
                    }}>
                        <div style={{
                            background: 'white',
                            padding: '2rem',
                            borderRadius: '12px',
                            width: '600px',
                            maxWidth: '90%',
                            maxHeight: '90vh',
                            overflowY: 'auto'
                        }}>
                            <h2 style={{ marginTop: 0 }}>Add New Record</h2>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                const formData = new FormData(e.target);
                                const rawData = Object.fromEntries(formData.entries());

                                // Filter out protected fields
                                const protectedNames = new Set(
                                    formFields.filter(f => f.protected).map(f => f.name)
                                );

                                const data = {};
                                Object.keys(rawData).forEach(key => {
                                    // Only include if NOT protected
                                    // Note: FormData keys match input names, which match field.name
                                    if (!protectedNames.has(key)) {
                                        data[key] = rawData[key];
                                    }
                                });

                                // Send data to backend
                                const submitData = async () => {
                                    setSubmitting(true);
                                    try {
                                        const response = await fetch('/api/mechanical/record', {
                                            method: 'POST',
                                            headers: {
                                                'Content-Type': 'application/json',
                                            },
                                            body: JSON.stringify(data),
                                        });
                                        if (response.ok) {
                                            setAlertConfig({ isOpen: true, message: "Record added successfully!", type: 'success' });
                                            setEditingItem(null);
                                            // Ideally reload data here
                                        } else {
                                            const error = await response.json();
                                            setAlertConfig({ isOpen: true, message: "Failed to add record: " + error.detail, type: 'error' });
                                        }
                                    } catch (err) {
                                        console.error(err);
                                        setAlertConfig({ isOpen: true, message: "Error submitting form", type: 'error' });
                                    } finally {
                                        setSubmitting(false);
                                    }
                                };
                                submitData();
                            }}>
                                <input type="hidden" name="spreadsheet_id" value={editingItem.id} />

                                <div style={{ marginBottom: '1rem' }}>
                                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '500', marginBottom: '0.25rem' }}>Select Sheet (Tab)</label>
                                    <select
                                        name="tab_id"
                                        value={selectedTabId}
                                        onChange={(e) => setSelectedTabId(e.target.value)}
                                        style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                                        required
                                    >
                                        {availableTabs.map(tab => (
                                            <option key={tab.sheetId} value={tab.sheetId}>
                                                {tab.title}
                                            </option>
                                        ))}
                                        {availableTabs.length === 0 && <option value="">Loading tabs...</option>}
                                    </select>
                                </div>

                                <div className="modal-form-grid">
                                    {formFields.length === 0 ? (
                                        <div style={{ gridColumn: 'span 2', textAlign: 'center', color: '#64748b' }}>
                                            <p>Loading form fields...</p>
                                        </div>
                                    ) : (
                                        formFields.map((field, index) => {
                                            const fieldName = field.name;
                                            const isProtected = field.protected;
                                            const lowerField = fieldName.toLowerCase();

                                            // Skip 'remarks' here
                                            if (lowerField === 'remarks') return null;

                                            // Determine input type
                                            let type = 'text';
                                            // User requested all fields accept any string. Removing number restriction.
                                            // if (/amount|total|percent|%|f\/s|per floor|received|mode pay/i.test(lowerField)) type = 'number';

                                            // Keep date for convenience, unless user wants text there too? 
                                            // "all fields should be accept any string" -> maybe even date?
                                            // Let's keep date picker for now as it's a specific UI widget, not just validation.
                                            if (/date/i.test(lowerField)) type = 'date';

                                            // Default value
                                            let defaultValue = '';
                                            if (lowerField === 'name') defaultValue = editingItem.name;

                                            return (
                                                <div key={index}>
                                                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '500', marginBottom: '0.25rem' }}>
                                                        {fieldName} {isProtected && <span style={{ fontSize: '0.7em', color: '#ef4444' }}>(Read-Only)</span>}
                                                    </label>
                                                    <input
                                                        name={fieldName}
                                                        type={type}
                                                        step={type === 'number' ? "any" : undefined}
                                                        defaultValue={defaultValue}
                                                        placeholder={fieldName}
                                                        disabled={isProtected}
                                                        style={{
                                                            width: '100%',
                                                            padding: '0.5rem',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: '4px',
                                                            backgroundColor: isProtected ? '#f1f5f9' : 'white',
                                                            color: '#1e293b',
                                                            cursor: isProtected ? 'not-allowed' : 'text'
                                                        }}
                                                    />
                                                </div>
                                            );
                                        })
                                    )}
                                </div>

                                {formFields.some(f => f.name.toLowerCase() === 'remarks') && (
                                    <div style={{ marginTop: '1rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '500', marginBottom: '0.25rem' }}>Remarks</label>
                                        {/* Find the exact casing of Remarks from headers */}
                                        <textarea
                                            name={formFields.find(f => f.name.toLowerCase() === 'remarks').name}
                                            rows="3"
                                            style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '4px', backgroundColor: 'white', color: '#1e293b' }}
                                        ></textarea>
                                    </div>
                                )}

                                <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button
                                        type="button"
                                        onClick={closeEditModal}
                                        style={{
                                            padding: '0.5rem 1rem',
                                            background: '#f1f5f9',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            fontWeight: '500'
                                        }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        style={{
                                            padding: '0.5rem 1rem',
                                            background: submitting ? '#9ca3af' : '#6366f1',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: submitting ? 'not-allowed' : 'pointer',
                                            fontWeight: '500',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.5rem'
                                        }}
                                    >
                                        {submitting && (
                                            <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" strokeOpacity="0.25"></circle>
                                                <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                        )}
                                        {submitting ? 'Saving...' : 'Save Record'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                ) : (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000
                    }}>
                        <div style={{
                            background: 'white',
                            padding: '2rem',
                            borderRadius: '12px',
                            width: '400px',
                            maxWidth: '90%'
                        }}>
                            <h2 style={{ marginTop: 0 }}>Edit File</h2>
                            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Editing: {editingItem.name}</p>

                            <div style={{ marginTop: '1rem' }}>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.9rem' }}>Description (Placeholder)</label>
                                <input type="text" placeholder="Enter description..." style={{
                                    width: '100%',
                                    padding: '0.5rem',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '6px'
                                }} />
                            </div>

                            <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                <button
                                    onClick={closeEditModal}
                                    style={{
                                        padding: '0.5rem 1rem',
                                        background: '#f1f5f9',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        fontWeight: '500'
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => {
                                        setAlertConfig({ isOpen: true, message: "Configuration for Excel/Edit will be added later.", type: 'info' });
                                        closeEditModal();
                                    }}
                                    style={{
                                        padding: '0.5rem 1rem',
                                        background: '#6366f1',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        fontWeight: '500'
                                    }}
                                >
                                    Save
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
                {/* Edit Row Modal Removed */}
            </div>
            <CustomAlert
                isOpen={alertConfig.isOpen}
                message={alertConfig.message}
                type={alertConfig.type}
                onClose={handleAlertClose}
            />
        </div>
    );
};

export default StatementDetail;
