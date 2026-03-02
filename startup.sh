#!/bin/bash
# Azure App Service startup script for Node.js
# This script runs when the app starts on Azure

# Set working directory
cd /home/site/wwwroot

# Ensure data directory exists for SQLite
mkdir -p /home/data

# Install production dependencies
npm ci --omit=dev

# Start the server
# The PORT environment variable is set by Azure App Service
exec npm start
