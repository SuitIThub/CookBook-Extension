# CookBook Chrome Extension

A Chrome extension that detects recipes on websites and allows you to import them into your CookBook application or view existing recipes.

## Features

- **Automatic Recipe Detection**: Detects recipes on web pages by looking for JSON-LD structured data
- **Recipe Import**: Import recipes from supported websites into your CookBook app
- **Recipe Preview**: View recipe details (title, subtitle, description, images) directly in the sidebar
- **Floating Sidebar**: Expandable sidebar that doesn't interfere with your browsing

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in the top right)
4. Click "Load unpacked"
5. Select the extension directory

## Usage

1. Navigate to a website with a recipe (e.g., Chefkoch.de)
2. If a recipe is detected, a floating sidebar icon will appear on the right side of the page
3. Click the icon to expand the sidebar
4. If the recipe doesn't exist in your CookBook app, you'll see an import preview
5. Click "Import Recipe" to add it to your CookBook
6. Once imported (or if it already exists), you'll see a preview with a button to open it in the app

## Configuration

The extension connects to `https://cookbook.suit-ji.com` by default. To change this, edit the `API_BASE_URL` constant in `content.js`.

## Icons

Place your extension icons in the `icons/` directory:
- `icon16.png` (16x16 pixels)
- `icon48.png` (48x48 pixels)
- `icon128.png` (128x128 pixels)

You can create simple icons or use an icon generator tool.

## Packaging

To create a ZIP package of the extension for distribution:

1. Double-click `pack-extension.bat` (Windows)
2. The script will create `CookBook-Extension-v1.0.0.zip` in the project directory
3. This ZIP file contains only the necessary files for the extension

The package includes:
- `manifest.json`
- `content.js`
- `background.js`
- `sidebar.css`
- `icons/` directory with all icon files

**Note:** README files and other development files are excluded from the package.

## Development

The extension consists of:
- `manifest.json`: Extension configuration
- `background.js`: Service worker that handles API calls (avoids CORS issues)
- `content.js`: Main logic for detecting recipes and managing the sidebar
- `sidebar.css`: Styles for the floating sidebar

## API Endpoints Used

- `GET /api/recipes?url={sourceUrl}`: Check if a recipe exists
- `GET /api/recipes?id={id}`: Get recipe details
- `POST /api/recipes/import/preview`: Get import preview
- `POST /api/recipes/import/url`: Import a recipe

## License

MIT

