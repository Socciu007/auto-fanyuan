#electron-quick

A basic Electron application needs just these files:

- `package.json` - Points to the app's main file and lists its details and dependencies.
- `main.js` - Starts the app and creates a browser window to render HTML. This is the app's **main process**.
- `index.html` - A web page to render. This is the app's **renderer process**.
- `preload.js` - A content script that runs before the renderer process loads.

You can learn more about each of these components in depth within the [Tutorial](https://electronjs.org/docs/latest/tutorial/tutorial-prerequisites).

## To Use
```bash
# Install dependencies
npm install
if error, try remove package-lock.json and node_modules folder and run 'npm install' again
# Run the app
npm start
```

When start, the app will open a browser window and display the index.html file.
Fill in the form and press `Play` button.
When run window will be minimized and actions will be executed automatically.
Don't close the app, if you want to stop the script, press `Ctrl + Shift + E`.
App will error with a screen is not compatible because robotjs use position of mouse.