# 🎓 CampusCore360

### Intelligent Campus ERP System with AI & RAG

CampusCore360 is an intelligent, full-stack Campus Enterprise Resource Planning (ERP) system designed to simplify and centralize academic and administrative operations.

The platform provides an integrated environment for managing students, faculty, courses, academics, attendance, examinations, and campus administration. It also integrates an AI-powered assistant named **Cami** and a document-based Retrieval-Augmented Generation (RAG) system to improve information accessibility and decision-making.

---

## 🌐 Live Application

🔗 [**Launch CampusCore360**](https://campuscore360-1.onrender.com/login)

---

## ✨ Key Features

- Centralized campus management system
- Secure authentication and authorization
- Role-based access control
- Interactive dashboards
- Student and faculty management
- Academic and course management
- Attendance and examination management
- AI-powered campus assistant
- Document-based intelligent question answering
- Responsive user interface
- Cloud deployment

---

## 🧩 ERP Modules

| Module              | Description                                       |
| ------------------- | ------------------------------------------------- |
| Authentication      | Secure login and account management               |
| Dashboard           | Centralized overview of campus activities         |
| Student Management  | Student profiles, records and course assignments  |
| Faculty Management  | Faculty information and academic responsibilities |
| Academic Management | Academic operations and course administration     |
| Attendance          | Attendance records and monitoring                 |
| Courses             | Course creation, management and enrollment        |
| Examinations        | Examination and academic result management        |
| Notifications       | Campus-related updates and announcements          |
| Administration      | User accounts, permissions and system operations  |
| AI Assistant        | Intelligent conversational assistance             |
| Knowledge Hub       | Document-grounded information retrieval           |

---

## 🤖 Meet Cami – Campus AI Assistant

**Cami** is the AI-powered assistant integrated into CampusCore360 to provide intelligent and interactive assistance to campus users.

It combines generative AI capabilities with relevant ERP information to deliver contextual responses.

### AI Assistant Capabilities

- Natural language interaction
- Context-aware responses
- Role-based information access
- Academic information assistance
- Campus-related query handling
- Intelligent document-based question answering

### Assistant Modes

#### 1. Assistant Mode

The general assistant mode handles conversational queries and relevant ERP-related questions using authorized campus information.

#### 2. Knowledge Mode

The knowledge mode uses Retrieval-Augmented Generation (RAG) to retrieve relevant information from authorized documents and generate document-grounded answers with source references.

---

## 📚 Retrieval-Augmented Generation (RAG)

CampusCore360 integrates a document-based RAG system to improve the accuracy, relevance, and reliability of AI-generated responses.

Unlike a conventional chatbot that relies only on its trained knowledge, the RAG system retrieves relevant information from uploaded documents before generating an answer.

### How the RAG System Works

#### Step 1: Document Upload

Authorized users upload supported documents to the Knowledge Hub.

#### Step 2: Text Extraction

The AI service extracts textual information from the uploaded documents.

#### Step 3: Text Chunking

Extracted content is divided into smaller, manageable sections called chunks.

#### Step 4: Vector Embedding

The document chunks are converted into numerical vector representations called embeddings.

#### Step 5: Vector Indexing

The generated embeddings are indexed to support efficient similarity-based retrieval.

#### Step 6: User Query Processing

When a user submits a question, the system processes the query and searches for relevant document content.

#### Step 7: Context Retrieval

The most relevant authorized document chunks are retrieved and supplied as context to the AI model.

#### Step 8: Response Generation

The AI model generates an answer using the retrieved information and provides source references where available.

### RAG Workflow

```text
Document Upload
       ↓
Text Extraction
       ↓
Text Chunking
       ↓
Vector Embedding
       ↓
Vector Indexing
       ↓
User Question
       ↓
Relevant Context Retrieval
       ↓
Generative AI Model
       ↓
Grounded Response with Citations
```

### Benefits of RAG

- Reduces AI hallucinations
- Improves contextual accuracy
- Provides document-based answers
- Supports source references
- Enables permission-scoped retrieval
- Improves access to institutional knowledge

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose                                |
| ---------- | -------------------------------------- |
| React.js   | Component-based user interface         |
| Vite       | Frontend development and build tooling |
| JavaScript | Client-side application logic          |
| CSS        | Styling and responsive layouts         |

### Backend

| Technology | Purpose                            |
| ---------- | ---------------------------------- |
| Node.js    | JavaScript runtime                 |
| Express.js | REST API development               |
| MongoDB    | Database management                |
| JWT        | Authentication and authorization   |
| REST API   | Frontend and backend communication |

### AI & Machine Learning

| Technology        | Purpose                               |
| ----------------- | ------------------------------------- |
| Python            | AI service development                |
| FastAPI           | AI service API                        |
| Google Gemini API | Generative AI capabilities            |
| RAG               | Document-grounded response generation |
| Vector Embeddings | Semantic information retrieval        |
| PyPDF             | PDF text extraction                   |
| NumPy             | Numerical processing                  |

### Development & Deployment

- Git and GitHub
- Render
- npm
- Python virtual environment
- Environment variables

---

## 🏗️ System Architecture

CampusCore360 follows a modular architecture consisting of a frontend application, backend server, database, and independent AI service.

```text
              ┌─────────────────────┐
              │        Users        │
              │ Admin/Faculty/Student│
              └──────────┬──────────┘
                         │
              ┌──────────▼──────────┐
              │   React Frontend    │
              │       + Vite        │
              └──────────┬──────────┘
                         │ REST API
              ┌──────────▼──────────┐
              │  Node.js + Express  │
              │   Backend Server    │
              └──────┬────────┬─────┘
                     │        │
             ┌───────▼───┐ ┌──▼──────────────┐
             │  MongoDB  │ │ Python FastAPI  │
             │ Database  │ │    AI Service   │
             └───────────┘ └──┬───────────┬──┘
                              │           │
                       ┌──────▼─────┐ ┌───▼────────┐
                       │ RAG System │ │ Gemini API │
                       └────────────┘ └────────────┘
```

### Architecture Overview

- **Frontend:** Handles user interaction and visualization.
- **Backend:** Manages business logic, authentication, permissions, and API requests.
- **Database:** Stores application and institutional information.
- **AI Service:** Processes AI requests, document retrieval, and generative responses.
- **RAG Pipeline:** Retrieves relevant document context before response generation.

---

## 📁 Project Structure

```text
CampusCore360/
│
├── Frontend/              # React and Vite application
│
├── Backend/               # Node.js and Express backend
│
├── AI-Service/            # Python FastAPI and RAG service
│
├── .gitignore
├── AGENTS.md
├── CampusCore360_SRS.docx
├── DEPLOYMENT_GUIDE.md
├── FRONTEND_CHECKLIST.md
├── FUTURE_WORK_PLAN.md
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js and npm
- Python
- MongoDB
- Git
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/mayankshakyacbr8577-collab/CampusCore360.git
cd CampusCore360
```

### 2. Setup Frontend

```bash
cd Frontend
npm install
npm run dev
```

### 3. Setup Backend

Open a new terminal:

```bash
cd Backend
npm install
node server.js
```

Configure the required backend environment variables and start the server using the scripts defined in `Backend/package.json`.

### 4. Setup AI Service

Open another terminal:

```bash
cd D:\campuscore360\AI-Service    
uvicorn app.main:app --reload --port 8000  
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install the AI service dependencies and configure the required environment variables according to the project files.

### 5. Environment Configuration

The application uses environment variables for sensitive credentials and service configuration.

Common configuration requirements include:

- MongoDB connection URI
- JWT secret
- Gemini API key
- Backend service URL
- AI service URL
- CORS configuration

**Important:** Never commit API keys, database credentials, or `.env` files to a public repository.

For deployment instructions, refer to `DEPLOYMENT_GUIDE.md`.

---

## 🔐 Security Features

- JWT-based authentication
- Role-based access control
- Protected API routes
- Password security
- Session and token management
- Permission-scoped AI retrieval
- Controlled access to institutional documents
- API rate limiting
- Environment-based secret management

---

## 🌟 Future Enhancements

- AI-powered resume analysis
- Advanced academic analytics
- Intelligent performance insights
- Predictive student performance analysis
- Enhanced campus automation
- Advanced AI-based recommendations
- Additional integrations with institutional systems

---

## 🎯 Project Objective

The primary objective of CampusCore360 is to transform conventional campus management into an intelligent, centralized, secure, and scalable digital platform.

By combining ERP functionality with Generative AI and Retrieval-Augmented Generation, the system aims to improve operational efficiency, information accessibility, and user experience across academic institutions.

---

## 👨‍💻 Contributors

Developed as an academic major project.

---

## 📌 Project Status

**Active Development | AI-Integrated Campus ERP**

---

\<p align="center">   \<b>CampusCore360\</b>\<br>   Empowering Campus Management with Artificial Intelligence \</p>
