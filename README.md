# GED – Gestion électronique de documents

Application full stack pour déposer, retrouver, consulter et envoyer des documents.

- **Backend :** Java 25, Spring Boot 4, Spring Security (JWT), Spring Data JPA, PostgreSQL, Flyway
- **Front :** Angular 22, ng-zorro, RxJS
- **Outils :** Docker Compose, Testcontainers, GitHub Actions

## Lancer la démonstration

Seul Docker est nécessaire.

```bash
docker compose up --build
```

| Adresse | Contenu |
|---|---|
| http://localhost:8080 | L'application |
| http://localhost:8025 | Mailpit, qui reçoit les emails envoyés par l'application |

| Compte de démonstration | Mot de passe | Rôle |
|---|---|---|
| `admin@ged.example` | `demo-admin` | Administrateur |
| `alice@ged.example` | `demo-alice` | Utilisateur |

Ces comptes et les dix documents fictifs n'existent qu'avec le profil `demo`, prévu pour un usage
local. Aucun email ne part vers une vraie adresse. Pour repartir de zéro : `docker compose down -v`.

Si le port 8080 ou 5432 est déjà pris, copiez `.env.example` en `.env` et changez-le.

## Fonctionnalités

- Connexion obligatoire, avec retour à la page demandée
- Recherche sans tenir compte des accents ni des majuscules, filtre par catégorie, tri et pagination
- Dépôt de plusieurs fichiers (10 Mo chacun), aperçu et téléchargement
- Suppression réservée à l'auteur du document et aux administrateurs
- Envoi de documents par email
- Tableau de bord

## Organisation

```
backend/src/main/java/fr/sogodogo/ged/
├── auth/        connexion, jetons, utilisateurs
├── document/    liste, recherche, dépôt, téléchargement, suppression
├── stats/       chiffres du tableau de bord
├── mail/        envoi de documents
├── storage/     enregistrement des fichiers
├── demo/        données de démonstration
└── common/      format des erreurs
frontend/        application Angular
```

### Choix techniques

- **Couches par fonctionnalité** (contrôleur → service → dépôt JPA) : l'application a peu de règles
  métier, une architecture hexagonale aurait surtout ajouté des conversions.
- **`FileStorage`** est une interface : le disque peut être remplacé par un stockage cloud.
- **Fichier et base cohérents** : le fichier est effacé si l'enregistrement en base échoue. À la
  suppression, il ne l'est qu'une fois la transaction validée.
- **Jeton de 2 heures**, vérifié par Spring Security Resource Server. Il n'est pas révoqué à la
  déconnexion, d'où sa durée courte.
- **Erreurs au format `ProblemDetail`** (RFC 9457), avec un code stable pour chaque cas.

## API

| Méthode | Route | Rôle |
|---|---|---|
| `POST` | `/api/auth/login` | Se connecter |
| `GET` | `/api/auth/me` | Utilisateur connecté |
| `GET` | `/api/documents` | Lister (`page`, `limit`, `search`, `category`, `sortOrder`) |
| `POST` | `/api/documents` | Déposer un fichier |
| `GET` | `/api/documents/{uuid}/download` | Télécharger |
| `DELETE` | `/api/documents/{uuid}` | Supprimer |
| `POST` | `/api/documents/send-email` | Envoyer par email |
| `GET` | `/api/stats/dashboard` | Chiffres du tableau de bord |

## Développer

Prérequis : JDK 25, Node.js 22 (22.22.3 ou plus récent) et Docker.

```bash
docker compose up -d db mailpit
```

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

```bash
cd frontend
npm ci
npm start
```

Le front est alors sur http://localhost:4200 et transmet `/api` au backend (port 8080).

### Tests

```bash
cd backend && ./mvnw verify
```

```bash
cd frontend && npx ng test
```

Les tests du backend utilisent un vrai PostgreSQL, démarré par Testcontainers : Docker doit être
lancé. Ceux du front demandent Chrome.

### Configuration du backend

| Variable | Rôle | Par défaut |
|---|---|---|
| `JWT_SECRET` | Signature des jetons, 32 caractères au moins | Aucun : obligatoire hors profil `demo` |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Base PostgreSQL | `ged` en local |
| `STORAGE_DIR` | Dossier des fichiers | `data/files` |
| `MAIL_HOST`, `MAIL_PORT` | Serveur SMTP | `localhost`, `1025` |
| `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_AUTH`, `MAIL_STARTTLS` | Connexion au serveur SMTP | Désactivée |
| `MAIL_FROM` | Expéditeur | `ged@example.test` |
