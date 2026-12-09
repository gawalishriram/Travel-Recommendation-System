# Travel Recommendation System

A full-stack AI-powered travel recommendation and management platform.

## Project Structure

```text
Travel-Recommendation-System/
+-- src/            # Backend (Spring Boot REST API)
+-- pom.xml         # Backend Maven configuration
+-- frontend/       # Frontend (React + Vite)
```

## Frontend - React (Vite)

Built with React 18, React Router, Vite, and Bootstrap 5.

### Run
```bash
cd frontend
npm install
npm run dev
```
Access at: http://localhost:5173 (proxies `/backend` to `http://localhost:8080`).

## Backend - Spring Boot

Built with Spring Boot 4, Spring Security, JWT, JPA/Hibernate, MySQL.

### Prerequisites
- Java 21+, MySQL 8.x on port 3306
- Create database: `travel`

### Run
```bash
./mvnw spring-boot:run
```
API at: http://localhost:8080

### Default Admin Credentials
- admin@travelai.com / admin123
- admin@gmail.com / admin123

## Tech Stack
- Frontend: React, Vite, React Router, Bootstrap 5
- Backend: Spring Boot 4, Spring Security
- Auth: JWT
- Database: MySQL 8 + Hibernate JPA
- Email: JavaMail (Gmail SMTP)
- Build: Maven, npm

## Author
Shriram Gawali - github.com/gawalishriram
