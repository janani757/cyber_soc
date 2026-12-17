# 🛡️ Cyber SOC — AI-Powered Cyber Threat Detection

A full-stack Security Operations Center (SOC) dashboard designed to monitor suspicious network activity, detect anomalies using machine learning, visualize threat events, and support security analysts.

## 🚀 Live Deployment

| Component | Platform | URL |
|---|---|---|
| Frontend Dashboard | Vercel | ## 🚀 Live Deployment

| **Component**      | **Platform** | **URL** |
| ------------------ | ------------ | ------- |
| Frontend Dashboard | Vercel | [https://cyber-soc-q3ty-rho.vercel.app/](https://cyber-soc-q3ty-rho.vercel.app/) |
| Backend / ML API   | Render | [https://cyber-soc-1.onrender.com](https://cyber-soc-1.onrender.com) |

## ✨ Key Features

- Real-time Cyber Threat Detection
- Machine Learning-Based Anomaly Detection
- Interactive Security Operations Dashboard
- Threat Analytics and Visualization
- CSV-Based Security Analysis
- Interactive Cyber Threat Map
- Backend API Integration|
| Backend / ML API | Render | https://cyber-soc-1.onrender.com |

## ✨ Key Features

- Security Operations Center dashboard
- Machine-learning-based network anomaly detection
- Global threat visualization and attack monitoring
- Real-time event updates using Socket.IO
- SOC Copilot for investigation assistance
- Threat intelligence and feed modules
- Security analytics and incident reporting
- JWT authentication and role-based access components

## 🧰 Technology Stack

- **Frontend:** React, React Router, Axios
- **Visualization:** Chart.js, Leaflet, React-Leaflet, vis-network
- **Backend:** Node.js, Express, Socket.IO
- **ML Service:** Python, Flask, NumPy, Pandas, Scikit-learn, Joblib
- **Deployment:** Vercel and Render

## 📁 Project Structure

```text
cyber_soc/
├── client/       # React frontend
├── server/       # Node.js / Express backend
├── ml-service/   # Python ML service
└── README.md
```

## 💻 Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/janani757/cyber_soc.git
cd cyber_soc
```

### 2. Start the ML service

```powershell
cd ml-service
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

### 3. Start the frontend

Open another terminal:

```powershell
cd client
npm install
npm start
```

### 4. Install backend dependencies

```powershell
cd server
npm install
```

Configure the required environment variables before starting backend services.

## 🔐 Security

- Keep API keys and database credentials out of Git.
- Use environment variables for production secrets.
- Restrict CORS to trusted frontend origins.
- Rotate any credentials accidentally committed to a public repository.

## 👩‍💻 Author

**Janani K.**

GitHub: https://github.com/janani757

Repository: https://github.com/janani757/cyber_soc
