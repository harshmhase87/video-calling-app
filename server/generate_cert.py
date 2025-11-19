#!/usr/bin/env python3
"""
Generate self-signed SSL certificate for HTTPS
Run: python generate_cert.py
"""
import subprocess
import os
import sys

# Check if openssl is available
if os.system("openssl version > nul 2>&1") != 0:
    print("ERROR: OpenSSL not found. Please install it or use Windows Subsystem for Linux.")
    print("On Windows, you can:")
    print("1. Install OpenSSL from: https://slproweb.com/products/Win32OpenSSL.html")
    print("2. Or use WSL: wsl openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes")
    sys.exit(1)

# Generate self-signed certificate
print("Generating self-signed SSL certificate...")
os.system('openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"')

if os.path.exists("cert.pem") and os.path.exists("key.pem"):
    print("✓ SSL certificates generated successfully!")
    print("  - cert.pem")
    print("  - key.pem")
    print("\nYou can now run the HTTPS server with:")
    print("  python main_https.py")
else:
    print("ERROR: Failed to generate certificates")
    sys.exit(1)
