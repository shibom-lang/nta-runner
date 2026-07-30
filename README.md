# NTA Runner

![NTA Runner Cover](assets/5.png)

**NTA Runner** is a satirical, mobile-first 2D endless runner built with HTML5 Canvas, Vanilla JavaScript, and CSS. The game playfully tackles the NEET exam paper leak controversies, featuring Indian Education Minister Dharmendra Pradhan dodging various obstacles.

## 🎮 Play the Game

Try it out directly in your browser:
**[Play NTA Runner Now!](https://sage-torte-54f571.netlify.app/)**

## 🚀 Features

*   **HTML5 Canvas Rendering:** Smooth 2D graphics and physics engine built entirely from scratch.
*   **Progressive Web App (PWA):** Fully installable on mobile devices (iOS/Android) with offline support and a native app feel.
*   **Responsive & Full-Screen:** Dynamically scales to fit any screen size, maintaining perfect aspect ratios and collision logic.
*   **Dynamic Difficulty:** Game speed progressively increases as you play, keeping the challenge fresh.
*   **Persistent High Score:** Uses `localStorage` to save your best score locally.
*   **Touch & Keyboard Support:** Tap the screen on mobile or press the `Spacebar` on desktop to jump.

## 🛠️ Technology Stack

*   **Frontend:** HTML5, CSS3, Vanilla JavaScript
*   **Offline/PWA:** Service Workers (`sw.js`), Web App Manifest
*   **Graphics:** Pixel-art style sprites and CSS background animations.

## 📁 File Structure

*   `index.html`: Main game container and PWA meta configuration.
*   `game.js`: The core game loop, physics engine, collision detection, and rendering logic.
*   `style.css`: Mobile-first styling, ensuring the game runs seamlessly without browser UI interference.
*   `sw.js`: Service worker handling the Cache-First strategy for offline play.
*   `manifest.json` / `webapp.manifest`: Configuration files for PWA installation.
*   `assets/`: Contains all game sprites, backgrounds, and icons.

## 🏃 How to Run Locally

You don't need any build tools or dependencies to run this game locally.

1.  Clone this repository:
    ```bash
    git clone https://github.com/shibom-lang/nta-runner.git
    cd nta-runner
    ```
2.  Serve the folder using any local web server. For example, using Python:
    ```bash
    python3 -m http.server 8000
    ```
3.  Open your browser and navigate to `http://localhost:8000`.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](../../issues).

## 📝 License

This project is open-source and available under the [MIT License](LICENSE).
