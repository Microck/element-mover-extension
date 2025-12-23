# Element Mover Extension

A browser extension that allows users to select and move DOM elements, view component information, and copy element positions directly within the webpage.

## Features

- **Move Elements:** Interactively select and drag any DOM element on the page.
- **Component Info:** View detailed information about selected elements.
- **Copy Positions:** Easily copy the coordinate positions of elements.

## Installation

### Chrome / Edge (Load Unpacked)
1. Clone or download this repository.
2. Open your browser's extension management page (`chrome://extensions` or `edge://extensions`).
3. Enable **Developer Mode**.
4. Click **Load unpacked** and select the extension directory.

### Firefox (Temporary Add-on)
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file from the extension directory.

## Usage

1. Click the **Element Mover** icon in your browser toolbar to open the popup.
2. Toggle the switch to **Enable** the mover functionality.
3. Hover over elements on the page to highlight them.
4. Click and drag an element to move it.
5. View element details in the overlay or popup.

## Permissions

- `activeTab`: Required to inject the content script that handles element selection and movement on the current page.

## Development

- `manifest.json`: Extension configuration (Manifest V2).
- `popup.html` / `popup.js`: The extension popup interface.
- `content.js`: Script injected into the webpage to handle DOM interactions.
- `background.js`: Background processes.
