# Secondary Sorting Delivery Software

A backend system for secondary chute/PTL sorting, barcode scanner integration, and route configuration using PostgreSQL.

## 🔍 Project Overview

This repository contains the backend code for a secondary sorting system used in package sorting operations.

Key capabilities:
- Scan package waybills (WBN)
- Resolve chute assignment using CSV-based sort plans
- Activate PTL / hardware display lights
- Track scan history and color logic
- Support Delhivery API lookup and local DB cache
- Upload chute and PTL configurations via spreadsheet

## 🧱 Tech Stack

- Node.js
- Express
- PostgreSQL
- `pg`
- `dotenv`
- `axios`
- `fast-csv`
- `multer`

## 🚀 Prerequisites

Install these first:

```bash
# Windows / macOS / Linux
node --version
npm --version
psql --version
