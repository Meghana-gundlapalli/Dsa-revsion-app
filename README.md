# DSA Revision & Problem Picker

A personal web app to log the DSA problems I solve and revise them before I forget the approach.

## Features

- Add, edit, delete, search, filter and sort problems
- Random revision sets from problems solved **before today**
- Higher priority for never-revised and difficult problems
- Multiple revision sessions per day with full history
- Dashboard and analytics
- JSON backup export and import

## Tech Stack

HTML5, CSS3, Vanilla JavaScript, LocalStorage. No backend or build step.

## Run Locally

1. Clone the repository and open the folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**.

Always use `http://127.0.0.1:5500`, because data is stored per browser and URL.

## Deploy on Vercel

Import the repository in Vercel, choose the **Other** framework preset and leave the build command empty.

## Data and Backup

Data stays in your browser's LocalStorage and does not sync between devices or sites. Use **Settings / Backup** to export a backup regularly, and import it to move your data.

## Project Structure

    index.html   Page layout and navigation
    style.css    Styling and responsive design
    script.js    Storage, revision logic and views

## Author

Gundlapalli Meghana
