# SecureTrust Digital Banking Platform

A modern digital banking platform built with security and user experience in mind.

## Features

- User Authentication & Authorization
- Secure Dashboard for Users and Admins
- Transaction Management
- Account Management
- Real-time Balance Updates
- Profile Management
- Secure File Upload

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start development server:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build
```

4. Start production server:
```bash
npm start
```

## Project Structure

```
securetrustbank/
├── assets/
│   └── images/         # Image assets
├── config/             # Configuration files
├── scripts/            # Utility scripts
├── server/            # Server-side code
├── src/               # Source code
├── styles.css         # Global styles
└── index.html         # Entry point
```

## Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000
NODE_ENV=production
```

## Cloud Deployment

This application is optimized for cloud deployment platforms. To deploy:

1. Push to your cloud provider
2. Set environment variables
3. Run build command
4. Start the application

## Security Notes

- All user data is stored securely
- Passwords are hashed
- Session management is implemented
- File upload validation is in place