# Emart - Simple E-commerce CRUD App

## Overview

This is a sample CRUD application using Node.js (Express) that connects to a MySQL database. The schema (`ecommerce_schema.sql`) creates an `emart` database with users, products, categories, orders, order_items, etc.

## Prerequisites

- Node.js 18+ and npm
- MySQL 8+ (or 5.7+) running
- Optional: Postman for testing

## Setup

1. Clone the project (or create project directory and add files as provided).
2. Import the SQL schema:
   - `mysql -u root -p < ecommerce_schema.sql`
   - Or use MySQL Workbench / phpMyAdmin to import `ecommerce_schema.sql`.
3. Install dependencies:
