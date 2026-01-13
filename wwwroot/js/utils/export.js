/**
 * Share Register System - Data Export Utilities
 * Export table data to CSV, Excel, and PDF formats
 */

const ExportUtils = {
    /**
     * Export data to CSV format
     * @param {Array} data - Array of objects to export
     * @param {string} filename - Filename without extension
     * @param {Object} options - Export options
     */
    toCSV(data, filename = 'export', options = {}) {
        const {
            columns = null, // Array of column keys to include
            headers = null, // Custom headers mapping { key: 'Header Label' }
            delimiter = ','
        } = options;

        if (!data || data.length === 0) {
            console.warn('ExportUtils: No data to export');
            return;
        }

        // Determine columns
        const cols = columns || Object.keys(data[0]);

        // Create header row
        const headerRow = cols.map(col => {
            const header = headers?.[col] || col;
            return this.escapeCSV(header, delimiter);
        }).join(delimiter);

        // Create data rows
        const rows = data.map(item => {
            return cols.map(col => {
                const value = item[col];
                return this.escapeCSV(value, delimiter);
            }).join(delimiter);
        });

        // Combine and create blob
        const csv = [headerRow, ...rows].join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }); // BOM for Excel

        this.downloadBlob(blob, `${filename}.csv`);
    },

    /**
     * Escape value for CSV
     */
    escapeCSV(value, delimiter = ',') {
        if (value === null || value === undefined) {
            return '';
        }

        const stringValue = String(value);

        // If contains delimiter, newline, or quote, wrap in quotes
        if (stringValue.includes(delimiter) || stringValue.includes('\n') || stringValue.includes('"')) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }

        return stringValue;
    },

    /**
     * Export data to Excel format (xlsx)
     * Uses a simple HTML table approach for compatibility
     * @param {Array} data - Array of objects to export
     * @param {string} filename - Filename without extension
     * @param {Object} options - Export options
     */
    toExcel(data, filename = 'export', options = {}) {
        const {
            columns = null,
            headers = null,
            sheetName = 'Sheet1',
            styles = true
        } = options;

        if (!data || data.length === 0) {
            console.warn('ExportUtils: No data to export');
            return;
        }

        const cols = columns || Object.keys(data[0]);

        // Build HTML table
        let html = `
            <html xmlns:o="urn:schemas-microsoft-com:office:office" 
                  xmlns:x="urn:schemas-microsoft-com:office:excel">
            <head>
                <meta charset="UTF-8">
                <!--[if gte mso 9]>
                <xml>
                    <x:ExcelWorkbook>
                        <x:ExcelWorksheets>
                            <x:ExcelWorksheet>
                                <x:Name>${sheetName}</x:Name>
                                <x:WorksheetOptions>
                                    <x:DisplayGridlines/>
                                </x:WorksheetOptions>
                            </x:ExcelWorksheet>
                        </x:ExcelWorksheets>
                    </x:ExcelWorkbook>
                </xml>
                <![endif]-->
                ${styles ? `
                <style>
                    table { border-collapse: collapse; }
                    th { 
                        background-color: #08CB00; 
                        color: white; 
                        font-weight: bold;
                        padding: 8px;
                        border: 1px solid #ddd;
                    }
                    td { 
                        padding: 6px; 
                        border: 1px solid #ddd;
                    }
                    tr:nth-child(even) { background-color: #f9f9f9; }
                </style>
                ` : ''}
            </head>
            <body>
                <table>
                    <thead>
                        <tr>
                            ${cols.map(col => `<th>${headers?.[col] || col}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${data.map(item => `
                            <tr>
                                ${cols.map(col => `<td>${item[col] ?? ''}</td>`).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </body>
            </html>
        `;

        const blob = new Blob([html], {
            type: 'application/vnd.ms-excel;charset=utf-8;'
        });

        this.downloadBlob(blob, `${filename}.xls`);
    },

    /**
     * Export data to PDF format
     * Creates a printable HTML document
     * @param {Array|HTMLElement} data - Data array or HTML element to print
     * @param {string} title - Document title
     * @param {Object} options - Export options
     */
    toPDF(data, title = 'Export', options = {}) {
        const {
            columns = null,
            headers = null,
            orientation = 'portrait',
            includeDate = true,
            logo = null,
            styles = null
        } = options;

        // Create print window
        const printWindow = window.open('', '_blank');

        if (!printWindow) {
            alert('Please allow popups to export PDF');
            return;
        }

        let content = '';

        if (data instanceof HTMLElement) {
            // Clone the element
            content = data.outerHTML;
        } else if (Array.isArray(data)) {
            // Build table from data
            const cols = columns || Object.keys(data[0] || {});

            content = `
                <table class="export-table">
                    <thead>
                        <tr>
                            ${cols.map(col => `<th>${headers?.[col] || col}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${data.map(item => `
                            <tr>
                                ${cols.map(col => `<td>${item[col] ?? ''}</td>`).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        }

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>${title}</title>
                <style>
                    @page {
                        size: ${orientation};
                        margin: 1cm;
                    }
                    
                    * {
                        box-sizing: border-box;
                    }
                    
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        font-size: 12px;
                        color: #333;
                        padding: 20px;
                    }
                    
                    .header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 20px;
                        padding-bottom: 10px;
                        border-bottom: 2px solid #08CB00;
                    }
                    
                    .header h1 {
                        font-size: 18px;
                        margin: 0;
                        color: #08CB00;
                    }
                    
                    .header .date {
                        font-size: 11px;
                        color: #666;
                    }
                    
                    .export-table {
                        width: 100%;
                        border-collapse: collapse;
                    }
                    
                    .export-table th {
                        background-color: #08CB00;
                        color: white;
                        padding: 10px 8px;
                        text-align: left;
                        font-weight: 600;
                        font-size: 11px;
                        text-transform: uppercase;
                    }
                    
                    .export-table td {
                        padding: 8px;
                        border-bottom: 1px solid #ddd;
                    }
                    
                    .export-table tr:nth-child(even) {
                        background-color: #f9f9f9;
                    }
                    
                    .export-table tr:hover {
                        background-color: #f5f5f5;
                    }
                    
                    .footer {
                        margin-top: 20px;
                        padding-top: 10px;
                        border-top: 1px solid #ddd;
                        font-size: 10px;
                        color: #666;
                        text-align: center;
                    }
                    
                    @media print {
                        body { padding: 0; }
                        .no-print { display: none; }
                    }
                    
                    ${styles || ''}
                </style>
            </head>
            <body>
                <div class="header">
                    ${logo ? `<img src="${logo}" alt="Logo" style="height: 40px;">` : ''}
                    <h1>${title}</h1>
                    ${includeDate ? `<span class="date">Generated: ${new Date().toLocaleString()}</span>` : ''}
                </div>
                
                ${content}
                
                <div class="footer">
                    Share Register System - Confidential
                </div>
                
                <script>
                    window.onload = function() {
                        window.print();
                        // Close after print dialog
                        window.onafterprint = function() {
                            window.close();
                        };
                    };
                </script>
            </body>
            </html>
        `;

        printWindow.document.write(html);
        printWindow.document.close();
    },

    /**
     * Export shareholder details card
     * @param {Object} shareholder - Shareholder data object
     * @param {Object} options - Export options
     */
    exportShareholderCard(shareholder, options = {}) {
        const content = `
            <div class="shareholder-card">
                <div class="card-section">
                    <h3>Personal Information</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>Full Name</label>
                            <span>${shareholder.fullName || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Type</label>
                            <span>${shareholder.type || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Date of Birth/Incorporation</label>
                            <span>${shareholder.dateOfBirth || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Gender</label>
                            <span>${shareholder.gender || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Nationality</label>
                            <span>${shareholder.nationality || 'N/A'}</span>
                        </div>
                    </div>
                </div>
                
                <div class="card-section">
                    <h3>Contact Information</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>Phone</label>
                            <span>${shareholder.phone || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Email</label>
                            <span>${shareholder.email || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Postal Address</label>
                            <span>${shareholder.postalAddress || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Residential Address</label>
                            <span>${shareholder.residentialAddress || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>Digital Address</label>
                            <span>${shareholder.digitalAddress || 'N/A'}</span>
                        </div>
                    </div>
                </div>
                
                <div class="card-section">
                    <h3>Identification</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>ID Type</label>
                            <span>${shareholder.idType || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>ID Number</label>
                            <span>${shareholder.idNumber || 'N/A'}</span>
                        </div>
                        <div class="info-item">
                            <label>TIN</label>
                            <span>${shareholder.tin || 'N/A'}</span>
                        </div>
                        ${shareholder.businessRegNumber ? `
                            <div class="info-item">
                                <label>Business Reg. No.</label>
                                <span>${shareholder.businessRegNumber}</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
                
                ${shareholder.shareholdings ? `
                    <div class="card-section">
                        <h3>Shareholdings</h3>
                        <table class="export-table">
                            <thead>
                                <tr>
                                    <th>Share Number</th>
                                    <th>Bank</th>
                                    <th>Shares</th>
                                    <th>Ownership %</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${shareholder.shareholdings.map(s => `
                                    <tr>
                                        <td>${s.shareNumber}</td>
                                        <td>${s.bank}</td>
                                        <td>${s.shares}</td>
                                        <td>${s.percentage}%</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                ` : ''}
            </div>
        `;

        // Create container element
        const container = document.createElement('div');
        container.innerHTML = content;

        const customStyles = `
            .shareholder-card { max-width: 800px; margin: 0 auto; }
            .card-section { margin-bottom: 25px; }
            .card-section h3 { 
                color: #08CB00; 
                border-bottom: 1px solid #ddd; 
                padding-bottom: 8px;
                margin-bottom: 15px;
            }
            .info-grid { 
                display: grid; 
                grid-template-columns: repeat(2, 1fr); 
                gap: 15px; 
            }
            .info-item label { 
                display: block; 
                font-size: 10px; 
                color: #666; 
                text-transform: uppercase;
                margin-bottom: 2px;
            }
            .info-item span { 
                font-size: 13px; 
                font-weight: 500;
            }
        `;

        this.toPDF(container.firstElementChild, `Shareholder - ${shareholder.fullName}`, {
            styles: customStyles,
            ...options
        });
    },

    /**
     * Download blob as file
     */
    downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    },

    /**
     * Export table element directly
     * @param {HTMLTableElement} table - Table element
     * @param {string} format - 'csv', 'excel', or 'pdf'
     * @param {string} filename - Filename
     */
    exportTable(table, format = 'csv', filename = 'export') {
        if (!(table instanceof HTMLTableElement)) {
            console.error('ExportUtils: Element is not a table');
            return;
        }

        // Extract data from table
        const headers = [];
        const data = [];

        // Get headers
        const headerRow = table.querySelector('thead tr');
        if (headerRow) {
            headerRow.querySelectorAll('th').forEach(th => {
                headers.push(th.textContent.trim());
            });
        }

        // Get data rows
        table.querySelectorAll('tbody tr').forEach(row => {
            const rowData = {};
            row.querySelectorAll('td').forEach((td, index) => {
                const key = headers[index] || `col${index}`;
                rowData[key] = td.textContent.trim();
            });
            data.push(rowData);
        });

        // Export based on format
        switch (format.toLowerCase()) {
            case 'csv':
                this.toCSV(data, filename);
                break;
            case 'excel':
            case 'xls':
            case 'xlsx':
                this.toExcel(data, filename);
                break;
            case 'pdf':
                this.toPDF(table, filename);
                break;
            default:
                console.error(`ExportUtils: Unknown format "${format}"`);
        }
    }
};

// Make available globally
window.ExportUtils = ExportUtils;

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExportUtils;
}
