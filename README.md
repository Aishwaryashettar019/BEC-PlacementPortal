# BEC Placement Portal 🎓

A web-based **Campus Placement Management System** designed to simplify and streamline the placement activities of Basaveshwar Engineering College (BEC), Bagalkote.

The portal provides a centralized platform for students and placement administrators to manage placement drives, applications, student profiles, recruitment activities and Skill Development Programs (SDPs).

## 🚀 Features

### 👨‍🎓 Student Module
- Student registration and secure login.
- Student profile management.
- View available placement drives.
- Check eligibility criteria for placement opportunities.
- Apply for eligible placement drives.
- Track application status.
- View placement-related notifications.
- Access Skill Development Programs (SDPs).

### 🛡️ Admin Module
- Admin authentication and dashboard.
- Manage placement drives.
- Manage student records and student directory.
- Manage Skill Development Programs.
- Track student applications.
- View placement reports and statistics.
- Publish announcements and notifications.

### 🌟 Additional Features
- Role-based access control.
- Secure authentication.
- Resume management.
- Placement drive tracking.
- Responsive user interface.
- MongoDB database integration.

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JWT, bcrypt |
| API Communication | Axios |
| Version Control | Git, GitHub |

## 📁 Project Structure

```text
BEC-PlacementPortal/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   └── student/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── services/
│   ├── templates/
│   ├── utils/
│   ├── server.js
│   ├── seed.js
│   └── package.json
│
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB (local installation or MongoDB Atlas)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Aishwaryashettar019/BEC-PlacementPortal.git
```

Navigate into the project:

```bash
cd BEC-PlacementPortal
```

### 2. Setup Frontend

```bash
cd client
npm install
```

Create your local environment file using the example:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Configure the API URL in `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend using the development script defined in `client/package.json` (typically):

```bash
npm run dev
```

### 3. Setup Backend

Open another terminal:

```bash
cd server
npm install
```

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure your backend environment variables in `server/.env`:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_refresh_secret

CLIENT_URL=http://localhost:3000
NODE_ENV=development

SUPER_ADMIN_EMAIL=your_admin_email
SUPER_ADMIN_PASSWORD=your_strong_password

TPO_EMAIL=your_tpo_email
TPO_PASSWORD=your_strong_password
```

Add your email configuration if you use the email functionality.

Start the backend using the appropriate script defined in `server/package.json`.

> **Important:** Never upload your actual `.env` files, passwords, database credentials or JWT secrets to GitHub.

## 🗄️ Database

The application uses MongoDB for storing application data.

Mongoose is used to define schemas and interact with the database.

The backend connects to MongoDB using the connection string configured in the environment variables.

## 🧪 Demo Data

This project includes sample company and placement drive information for demonstration and development purposes.

**Note:** Demo placement drives are illustrative examples and should not be treated as confirmed company recruitment announcements.

## 🔐 Security

- Password hashing using bcrypt.
- JWT-based authentication.
- Environment variables for sensitive configuration.
- Git ignore rules for credentials, uploads and temporary files.
- Role-based access control.

## 🔮 Future Enhancements

- Email and SMS notifications.
- Advanced placement analytics.
- Enhanced student performance tracking.
- Integration with external recruitment platforms.
- Deployment with cloud-based infrastructure.

## 📸 Project Screenshots

### Homepage
<img width="1917" height="910" alt="image" src="https://github.com/user-attachments/assets/e2f73248-6fd0-4d96-92e9-6ffd6fae150e" />


### Placement Drives
<img width="1917" height="911" alt="image" src="https://github.com/user-attachments/assets/2b7820a3-eb3e-4b56-b525-8572158c8397" />


### Skill Development Programs
<img width="1912" height="917" alt="image" src="https://github.com/user-attachments/assets/861c3ced-833f-4290-8303-24f8caaa949d" />


### Admin Dashboard
<img width="1917" height="911" alt="image" src="https://github.com/user-attachments/assets/66681be6-06d4-45be-b2c9-f428387ad60c" />


## 👩‍💻 Developed By

**Aishwarya Shettar**

Information Science and Engineering  
Basaveshwar Engineering College, Bagalkote

GitHub: [Aishwaryashettar019](https://github.com/Aishwaryashettar019)

## 📌 Repository

[https://github.com/Aishwaryashettar019/BEC-PlacementPortal](https://github.com/Aishwaryashettar019/BEC-PlacementPortal)

---

⭐ If you find this project useful, consider giving the repository a star!
