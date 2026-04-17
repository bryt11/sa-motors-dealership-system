# Dealership Management System

## Overview

This project is a complete internal dealership management system designed to run locally for a car dealership team.

The system allows management of vehicle stock, investor relationships, financial tracking, and document/media handling, all integrated with an Excel-based data source.

---

## Key Features

### Vehicle Management

- Add, edit, and delete vehicles
- Uses **Stock ID as the unique identifier** across the entire system
- Tracks vehicle lifecycle (stock → sold)

### Excel Integration

- Excel file (`data/database.xlsx`) acts as the main data source
- Changes in the application are written back to Excel
- Data is loaded dynamically from Excel into the system

### Financial Tracking

- Automatic calculation of:
  - Total Cost (Price + Reconditioning)
  - Profit (Sale Price - Total Cost)

- Investor share calculated dynamically in the frontend

### Media & Document Management

- Upload and manage:
  - Vehicle photos
  - Documents (PDFs, invoices, etc.)

- Files are stored in a structured backend folder system:

Cars/
STOCK_ID/
Photos/
Documents/
ServiceHistory/
MOT/
Purchase/
Sale/
Delivery/
Collection/

### Investor Management

- Investor dashboard with:
  - Budget tracking
  - Profit overview
  - Assigned vehicles

- Automatic folder creation for each investor

---

## Tech Stack

- Backend: Node.js (Express)
- Frontend: HTML, CSS, JavaScript
- Data Storage: Excel (XLSX)
- File Handling: Local filesystem

---

## How to Run

1. Install dependencies:
   npm install

2. Start the server:
   node server.js

3. Open in browser:
   http://localhost:3000

---

## Notes

- The system is designed to run locally (no authentication required)
- The Excel file should be closed while the system is writing to it
- Folders (Cars/, Investors/) are automatically created when adding vehicles

---

## Project Structure

sa_motors/
├── public/
├── data/
│ └── database.xlsx
├── server.js
├── package.json
├── README.md

---

## Author

BUO

---
