import ssl
import uvicorn
from main import app

if __name__ == "__main__":
    # Create SSL context
    ssl_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ssl_context.load_cert_chain("cert.pem", "key.pem")
    
    print("🔒 Starting HTTPS server on https://0.0.0.0:8000")
    print("   Your IP address: Use https://YOUR_IP:8000")
    print("   Browser may show 'Not secure' - that's normal for self-signed certs")
    print("   Click 'Advanced' and continue")
    
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        ssl_context=ssl_context,
        reload=True
    )
