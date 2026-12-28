# YARUKI — 始めるとやる気が出てくる

> ⚠️ **Note:** This project was **vibecoded with AI**, so the code may contain bugs. Back up your data regularly (**⋯ Khác / More → Download .json**).

**Live site:** https://huuduydang2206-lab.github.io/my-yaruki/

## About

YARUKI is a web app for organising daily study and life: calendar, tasks, habits, flashcards, notes, expenses and study tracking. The Japanese title means "once you start, the motivation follows".

It is built with plain HTML, CSS and JavaScript, with no build step. Data is stored in the browser (`localStorage`) and synced through Firebase when you sign in.

## Features

- **Calendar:** daily notes, tasks and subtasks, recurring tasks, coloured labels, search, reminders, print or save as PDF.
- **Habits:** daily check-ins, streaks, yearly heatmap.
- **Flashcards:** spaced repetition, Japanese speech, example sentences from Tatoeba, file import.
- **Notebook, Expenses, Study, Monthly report, Tools.**
- **Announcement board:** signed-in users can read, admins can post.
- **Focus timer**, background music, multiple themes, light and dark mode.
- **5 languages:** English (default), Vietnamese, Japanese, Chinese, Russian.

## Site structure

```mermaid
flowchart TD
    Home["index.html"] --> Header["Header<br/>timer, appearance, menu, account"]
    Home --> Tabs["Tab bar"]
    Tabs --> Dash["Dashboard<br/>#dashboard"]
    Tabs --> Cal["Calendar<br/>#lich"]
    Tabs --> Habit["Habits<br/>#thoi-quen"]
    Tabs --> Card["Flashcards<br/>#the-ghi-nho"]
    Tabs --> Note["Notebook<br/>#so-ghi-chep"]
    Tabs --> Money["Expenses<br/>#chi-tieu"]
    Tabs --> Study["Study<br/>#hoc-tap"]
    Tabs --> Report["Report<br/>#bao-cao"]
    Tabs --> Tool["Tools<br/>#cong-cu"]
    Tabs --> Chat["Announcements<br/>#chat"]
    Header --> Bug["Bug report<br/>#bao-loi"]
    Header --> Acc["Log in / Sign up"]
```

## Code structure

### Folders

```text
my-yaruki/
├── index.html              # All pages and dialogs
├── css/
│   └── style.css           # Styles and themes
├── img/                    # Favicon and icon images
├── js/
│   ├── i18n.js             # Translations
│   ├── firebase-config.js  # Firebase configuration
│   ├── firebase-sync.js    # Sign-in and data sync
│   ├── app.js              # Main features
│   ├── chat.js             # Announcement board
│   ├── gamification.js     # Level and coins for the Game theme
│   ├── bug-report.js       # Bug report submission
│   └── script.js           # Currently not used by index.html
└── .gitignore
```

### How the parts connect

```mermaid
flowchart LR
    HTML["index.html"] --> CSS["style.css"]
    HTML --> JS

    subgraph JS["JavaScript"]
        I18N["i18n.js"]
        Config["firebase-config.js"]
        Sync["firebase-sync.js"]
        App["app.js"]
        ChatJS["chat.js"]
        Game["gamification.js"]
    end

    Config --> Sync
    App --> I18N
    App <--> Local[("localStorage")]
    Sync <--> Local
    Sync <--> Auth["Firebase Auth"]
    Sync <--> DB[("Cloud Firestore")]
    ChatJS <--> DB
    Game --> Local
    App --> Tatoeba["Tatoeba API"]
```

## Run locally

```bash
git clone https://github.com/huuduydang2206-lab/my-yaruki.git
cd my-yaruki
python -m http.server 8000
```

Then open http://localhost:8000

## Use your own Firebase

1. Create a Firebase project and enable **Authentication → Email/Password** and **Cloud Firestore**.
2. Replace the configuration in `js/firebase-config.js`.
3. Set up **Firestore Rules** so users can only read and write their own data, and only admins can post announcements. The repository does not include a rules file.
4. To grant admin rights, create the document `admins/{uid}`.

## Known limitations

- Bug report submission is not set up (`ENDPOINT` in `js/bug-report.js` is empty).
- Some features need a network connection: sync, example sentences, announcements.
