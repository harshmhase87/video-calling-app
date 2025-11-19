#!/usr/bin/env python3
"""
Simple HTTPS server generator using Python built-in ssl
No external tools needed!
"""
import ssl
import os
from pathlib import Path

# Create a temporary self-signed certificate using Python's ssl module
print("Creating self-signed certificate...")

# Generate certificate command (cross-platform)
import subprocess
import sys

cert_path = Path("cert.pem")
key_path = Path("key.pem")

# Check if certificates already exist
if cert_path.exists() and key_path.exists():
    print("✓ Certificates already exist!")
else:
    # Try using Python's built-in capabilities
    try:
        # Use OpenSSL if available
        cmd = [
            'openssl', 'req', '-x509', '-newkey', 'rsa:4096',
            '-keyout', 'key.pem', '-out', 'cert.pem',
            '-days', '365', '-nodes',
            '-subj', '/CN=localhost'
        ]
        result = subprocess.run(cmd, capture_output=True)
        
        if result.returncode == 0:
            print("✓ Certificates generated with OpenSSL!")
        else:
            raise Exception("OpenSSL failed")
            
    except (FileNotFoundError, Exception) as e:
        print(f"Note: {e}")
        print("Creating certificates with Python's ssl module...")
        
        # Fallback: Create self-signed cert using Python
        import tempfile
        from cryptography import x509
        from cryptography.x509.oid import NameOID
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.backends import default_backend
        from cryptography.hazmat.primitives.asymmetric import rsa
        import ipaddress
        import datetime
        
        # Generate private key
        private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048,
            backend=default_backend()
        )
        
        # Create certificate
        subject = issuer = x509.Name([
            x509.NameAttribute(NameOID.COMMON_NAME, u"localhost"),
        ])
        
        cert = x509.CertificateBuilder().subject_name(
            subject
        ).issuer_name(
            issuer
        ).public_key(
            private_key.public_key()
        ).serial_number(
            x509.random_serial_number()
        ).not_valid_before(
            datetime.datetime.utcnow()
        ).not_valid_after(
            datetime.datetime.utcnow() + datetime.timedelta(days=365)
        ).add_extension(
            x509.SubjectAlternativeName([
                x509.DNSName(u"localhost"),
                x509.DNSName(u"127.0.0.1"),
                x509.IPAddress(ipaddress.IPv4Address("127.0.0.1")),
            ]),
            critical=False,
        ).sign(private_key, hashes.SHA256(), default_backend())
        
        # Save private key
        with open("key.pem", "wb") as f:
            f.write(private_key.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.TraditionalOpenSSL,
                encryption_algorithm=serialization.NoEncryption()
            ))
        
        # Save certificate
        with open("cert.pem", "wb") as f:
            f.write(cert.public_bytes(serialization.Encoding.PEM))
        
        print("✓ Certificates generated with Python!")

if cert_path.exists() and key_path.exists():
    print(f"✓ Ready to use HTTPS!")
    print(f"\nRun: python main_https.py")
else:
    print("ERROR: Could not generate certificates")
    sys.exit(1)
