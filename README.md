# SPEAR — Sustainable Predictive Enterprise Assessment Rating
### AI-Driven Cash Flow Prediction, Risk Flagging & Digital Underwriting Platform
*Developed for the NABARD Hackathon @ Global Fintech Fest 2026*

---

## 1. System Overview

SPEAR is a next-generation credit underwriting and risk assessment platform designed specifically for rural micro-enterprises, Self-Help Groups (SHGs), and Farmer Producer Organizations (FPOs). 

Traditional credit scoring relies heavily on formal credit bureau histories (e.g., CIBIL), which often exclude rural businesses. SPEAR shifts the underwriting paradigm from **collateral-backed static scoring** to **predictive cash-flow-based underwriting** (aligned with RBI’s digital lending guidelines favoring explainability and consent-based data sharing).

```mermaid
graph TB
    subgraph Client ["React Frontend (Vite)"]
        Login["Unified Login / Register"]
        EP["Enterprise Portal (Tamil / English)"]
        BP["Bank Employee Portal"]
        Icons["Custom SVG Icon Library"]
    end
    subgraph Server ["Node.js/Express Server"]
        Auth["Auth & JWT Middleware"]
        TX["Transaction & Ledgers"]
        Score["SPEAR Recalculation Engine"]
        Loan["Underwriting & KFS Generator"]
        Chat["AI Chatbot Context Injector"]
        DB[(SQLite Database)]
    end
    EP --> TX
    EP --> Score
    EP --> Loan
    EP --> Chat
    BP --> Score
    BP --> Loan
    TX --> Score
    Score --> DB
    Auth --> DB
    Loan --> DB
    Chat --> OpenRouter["OpenRouter LLM Fallback Chain"]
```

---

## 2. Technology Stack

### Frontend Core
*   **Framework**: React (Vite-powered SPA)
*   **Routing**: React Router (v7) — provides strict role-based routing and page redirection
*   **Styling**: Vanilla CSS custom design system with CSS custom properties (variables), tailored navy/teal/gold institutional banking color palette, card-based layouts, and responsive breakpoints (supports rural mobile devices)
*   **Data Visualization**: Recharts (fully responsive Area, Line, and Bar charts for cash flow analytics and risk distribution)
*   **i18n**: Lightweight custom localization context supporting instant English and Tamil translation toggles

### Backend Core
*   **Runtime**: Node.js & Express
*   **Database**: SQLite (`better-sqlite3` synchronous driver for instant transaction writes and atomic score recalculations)
*   **Authentication**: JSON Web Token (JWT) with secure HTTP headers
*   **LLM API Integration**: OpenRouter SDK with a multi-model fallback chain (`google/gemini-2.0-flash-001`, `meta-llama/llama-4-scout`, etc.) for robust financial assistant services

---

## 3. Core Features

### A. Unified Login & Enterprise Registration
*   **Single Login Screen**: Automatically routes users to either the Bank Portal or Enterprise Portal based on database account roles.
*   **Rural-Focused Registration**: Allows self-help groups and farming businesses to register with attributes like **Entity Type** (Individual, SHG, FPO), **Business Sector** (Agriculture, Poultry, Dairy, Handicrafts, etc.), **Location**, **Years in Business**, **Number of Members**, and **Data Update Cadence** (Daily, Weekly, Monthly).

### B. Enterprise Portal (Tamil & English support)
*   **SPEAR Score Dashboard**: Shows current score and risk level (Low, Medium, High). Expands into a detailed, interactive **7-Factor Explainability Matrix** showing how each metric was calculated.
*   **Cash Flow Chart**: Visualizes income, expenses, and net profit over time. Displays **dashed projection lines** three periods into the future based on a weighted moving average.
*   **Data Entry Form**: Real-time ledger entry for business income and expenses. Submitting an entry triggers an **immediate recalculation** of the SPEAR score.
*   **AI Financial Assistant**: A chatbot that understands your business's ledger. The backend automatically injects the user's score, risk flag, and recent transaction history into the prompt context to answer questions like *"Why is my risk flag medium?"* or *"What can I do to improve my score?"*.
*   **Risk-Adaptive Loan Application**:
    *   *Low Risk*: Simple loan amount + tenure inputs with streamlined approval consent.
    *   *Medium Risk*: Prompts for additional details (Co-guarantor info, SHG group guarantee, and collateral-lite notes).
    *   *High Risk*: Disables standard application and recommends **Supportive Alternatives** (SHG Group Lending, NABARD-refinanced schemes, and Financial Literacy workshops).

### C. Bank Employee Portal
*   **Underwriter Dashboard**: Highlights portfolio metrics (Total Active Customers, Active Loans, Outstanding Balance, NPA Count).
*   **New Loan Requests Queue**: Live, actionable queue of pending applications.
*   **Early Warning Alerts Widget**: Real-time flags identifying customers showing signs of distress (e.g., *"Expense ratio exceeded 114% in latest period"* or *"Net profit declined for 3 consecutive periods"*).
*   **Customer Profile Drilldown**:
    *   Full identity attributes and contact information.
    *   Historical loan performance.
    *   Interactive cash flow chart and score breakdown.
    *   **3-Tier Loan Decision Panel**:
        *   *Approve*: Generates an official, compliant **Key Fact Statement (KFS)** detailing total repayment, EMIs, interest rate, cooling-off period, and grievance redressal officer.
        *   *Approve with Conditions*: Allows selecting conditional formalities (e.g., reduced sanctioned amount, shorter tenure, step-up disbursals).
        *   *Refer to Alternative*: Directly routes high-risk applicants to specialized rural finance pathways instead of a raw rejection.

---

## 4. The SPEAR Underwriting Engine
The Sustainable Predictive Enterprise Assessment Rating (SPEAR) engine evaluates **7 distinct factors** weighted to reflect rural enterprise realities:

| Factor | Weight | Evaluation Method | Rationale |
|:---|:---:|:---|:---|
| **Income Stability** | 20% | Coefficient of variation of monthly income over the past 6 periods. | Rewards predictable revenue streams over volatile spikes. |
| **Expense Discipline** | 15% | Average ratio of expenses to income. | Ensures the business maintains healthy operating margins. |
| **Cash Flow Trend** | 15% | Linear regression slope of net cash flow over the past 3 periods. | Identifies growing, stagnant, or declining micro-enterprises. |
| **Repayment History** | 20% | Calculated from historical loan table performance (on-time, delayed, defaulted). | Builds trust using past banking performance. |
| **Business Tenure** | 10% | Logarithmic scaling of years active (maxes at 5+ years). | Acknowledges survival rate stability of older micro-enterprises. |
| **Sector Modifier** | 10% | Database lookup modifier (e.g., Agriculture/Dairy have lower volatility modifiers). | Calibrates scores against local climate or market sector risks. |
| **Entity Modifier** | 10% | Modifier based on entity type (FPOs and SHGs receive a score boost). | Reflects the lower risk profile of collective accountability. |

---

## 5. Workflows & State Updates

```mermaid
sequenceDiagram
    autonumber
    actor Enterprise
    actor Banker
    participant API as Express API
    participant Engine as SPEAR Engine
    participant DB as SQLite DB

    Enterprise->>API: Log transaction (Income/Expense)
    API->>DB: Insert transaction row
    API->>Engine: Trigger recalculateScore(userId)
    Engine->>DB: Fetch last 6 periods of cash flows
    Engine->>Engine: Run 7-factor calculation
    Engine->>DB: Write new score & check alert thresholds
    DB-->>API: Return updated score
    API-->>Enterprise: Return instant UI score update
    
    Banker->>API: View Customer Profile
    API->>DB: Query customer data & active alerts
    API-->>Banker: Render cash flow charts + alerts list
```

---

## 6. Database Schema
The database is structured in `server/data/nabard.db` with the following entities:

*   **`users`**: Details account credentials, full name, role, entity type, sector, years active, member count, data cadence, and KYC status.
*   **`transactions`**: Double-entry ledger recording type (`income` or `expense`), amount, category, date, and descriptions.
*   **`scores`**: Time-series log storing computed score outputs, risk flags (`low`, `medium`, `high`), and full breakdown JSON packets.
*   **`loan_requests`**: Stores pending loan amounts, purposes, requested tenures, guarantor details, and consent flags.
*   **`loan_history`**: History of active or completed loans, interest rates, disbursal dates, outstanding balances, and repayment status.
*   **`alerts`**: Storehouse of system-generated early warning flags for banker dashboards.

---

## 7. How to Run Locally

### Prerequisites
*   Node.js (v18+)
*   npm

### Installation
1.  Navigate to the project directory:
    ```bash
    cd NABARD-HACKATHON
    ```
2.  Install server dependencies:
    ```bash
    cd server && npm install
    ```
3.  Install client dependencies:
    ```bash
    cd ../client && npm install
    ```

### Running Server & Client
*   **Start the Backend API**:
    ```bash
    cd server && node src/index.js
    ```
    *(Runs on `http://localhost:3001`)*
*   **Start the Frontend Client**:
    ```bash
    cd client && npm run dev
    ```
    *(Runs on `http://localhost:5173`)*
