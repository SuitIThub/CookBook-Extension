// Content script to detect recipes and inject sidebar

// Helper function to send messages to background script
function sendMessage(action, data) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action, ...data }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response && response.success) {
        resolve(response.data);
      } else {
        reject(new Error(response?.error || 'Unknown error'));
      }
    });
  });
}

// Function to detect recipe JSON-LD in the page
function detectRecipeJSON() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent);
      
      // Check if it's a single recipe object
      if (data['@type'] === 'Recipe' || data['@type'] === 'https://schema.org/Recipe') {
        return data;
      }
      
      // Check if it's an array containing a recipe
      if (Array.isArray(data)) {
        const recipe = data.find(item => 
          item['@type'] === 'Recipe' || item['@type'] === 'https://schema.org/Recipe'
        );
        if (recipe) return recipe;
      }
      
      // Check if it's a graph with a recipe
      if (data['@graph'] && Array.isArray(data['@graph'])) {
        const recipe = data['@graph'].find(item => 
          item['@type'] === 'Recipe' || item['@type'] === 'https://schema.org/Recipe'
        );
        if (recipe) return recipe;
      }
    } catch (e) {
      // Invalid JSON, skip
      continue;
    }
  }
  
  return null;
}

// Extract all JSON-LD from the page (for direct import)
function extractAllJsonLd() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  const items = [];
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent);
      if (Array.isArray(data)) {
        items.push(...data);
      } else if (data['@graph'] && Array.isArray(data['@graph'])) {
        items.push(...data['@graph']);
      } else {
        items.push(data);
      }
    } catch (e) {
      continue;
    }
  }
  return items.length === 1 ? items[0] : items;
}

// Function to inject sidebar into the page
function injectSidebar() {
  // Check if sidebar already exists
  if (document.getElementById('cookbook-sidebar')) {
    return;
  }
  
  const sidebar = document.createElement('div');
  sidebar.id = 'cookbook-sidebar';
  const iconUrl = chrome.runtime.getURL('icons/icon48.png');
  sidebar.innerHTML = `
    <div class="cookbook-sidebar-header">
      <button class="cookbook-toggle-btn" id="cookbook-toggle">
        <img src="${iconUrl}" alt="CookBook" class="cookbook-icon" />
      </button>
      <h3 class="cookbook-title">CookBook</h3>
      <button class="cookbook-settings-btn" id="cookbook-settings" title="Settings">
        ⚙️
      </button>
    </div>
    <div class="cookbook-sidebar-content" id="cookbook-content">
      <div class="cookbook-loading">Loading...</div>
    </div>
  `;
  
  document.body.appendChild(sidebar);
  
  // Initialize sidebar functionality
  initializeSidebar();
}

// Apply theme to sidebar
async function applyTheme() {
  const sidebar = document.getElementById('cookbook-sidebar');
  if (!sidebar) return;
  
  try {
    const theme = await sendMessage('getTheme');
    const effectiveTheme = await getEffectiveTheme(theme);
    
    sidebar.classList.remove('cookbook-theme-light', 'cookbook-theme-dark');
    sidebar.classList.add(`cookbook-theme-${effectiveTheme}`);
  } catch (error) {
    console.error('Error applying theme:', error);
  }
}

// Get effective theme (resolve 'auto' to 'light' or 'dark')
async function getEffectiveTheme(theme) {
  if (theme !== 'auto') {
    return theme;
  }
  
  // Check browser/system preference
  const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  
  return systemPrefersDark ? 'dark' : 'light';
}

// Initialize sidebar functionality
async function initializeSidebar() {
  const toggleBtn = document.getElementById('cookbook-toggle');
  const settingsBtn = document.getElementById('cookbook-settings');
  const sidebar = document.getElementById('cookbook-sidebar');
  const content = document.getElementById('cookbook-content');
  
  // Apply theme
  await applyTheme();
  
  // Listen for theme changes (for auto mode)
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', async () => {
    const theme = await sendMessage('getTheme');
    if (theme === 'auto') {
      await applyTheme();
    }
  });
  
  // Toggle sidebar
  toggleBtn.addEventListener('click', () => {
    sidebar.classList.toggle('cookbook-expanded');
  });
  
  // Settings button
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sidebar.classList.add('cookbook-expanded');
    showSettings(content);
  });
  
  // Check if API base URL is configured
  try {
    const apiBaseUrl = await sendMessage('getApiBaseUrl');
    if (!apiBaseUrl) {
      // Show settings to configure URL
      sidebar.classList.add('cookbook-expanded');
      showSettings(content);
      return;
    }
    
    // Get current page URL
    const currentUrl = window.location.href;
    
    // Check if recipe exists
    checkRecipeExists(currentUrl, content);
  } catch (error) {
    content.innerHTML = `
      <div class="cookbook-error">
        <p>Error loading extension. Please try again.</p>
      </div>
    `;
  }
}

// Check if recipe exists in the app
async function checkRecipeExists(url, contentElement) {
  try {
    const result = await sendMessage('checkRecipeExists', { url });
    
    if (result.exists) {
      // Recipe exists, show preview
      showRecipePreview(result.data.recipeId, result.data.url, contentElement);
    } else {
      // Recipe doesn't exist, show import preview
      showImportPreview(url, contentElement);
    }
  } catch (error) {
    console.error('Error checking recipe:', error);
    contentElement.innerHTML = `
      <div class="cookbook-error">
        <p>Error connecting to CookBook. Please try again later.</p>
        <p style="font-size: 12px; margin-top: 8px; color: #999;">${escapeHtml(error.message)}</p>
      </div>
    `;
  }
}

// Show recipe preview
async function showRecipePreview(recipeId, recipeUrl, contentElement) {
  try {
    const recipe = await sendMessage('getRecipe', { recipeId });
    
    // Build preview HTML
    let imagesHtml = '';
    if (recipe.images && recipe.images.length > 0) {
      imagesHtml = `
        <div class="cookbook-image-carousel">
          <div class="cookbook-images">
            ${recipe.images.map((img, index) => `
              <img src="${img.url || img}" alt="${recipe.title}" class="cookbook-image ${index === 0 ? 'active' : ''}" />
            `).join('')}
          </div>
          ${recipe.images.length > 1 ? `
            <div class="cookbook-carousel-controls">
              <button class="cookbook-carousel-btn" id="cookbook-prev">‹</button>
              <div class="cookbook-carousel-indicators">
                ${recipe.images.map((_, index) => `
                  <span class="cookbook-indicator ${index === 0 ? 'active' : ''}" data-index="${index}"></span>
                `).join('')}
              </div>
              <button class="cookbook-carousel-btn" id="cookbook-next">›</button>
            </div>
          ` : ''}
        </div>
      `;
    }
    
    contentElement.innerHTML = `
      <div class="cookbook-recipe-preview">
        ${imagesHtml}
        <div class="cookbook-recipe-info">
          <h2 class="cookbook-recipe-title">${escapeHtml(recipe.title)}</h2>
          ${recipe.subtitle ? `<h3 class="cookbook-recipe-subtitle">${escapeHtml(recipe.subtitle)}</h3>` : ''}
          ${recipe.description ? `<p class="cookbook-recipe-description">${escapeHtml(recipe.description)}</p>` : ''}
          <a href="${recipeUrl}" target="_blank" class="cookbook-open-btn">
            Open in CookBook →
          </a>
        </div>
      </div>
    `;
    
    // Initialize image carousel if there are multiple images
    if (recipe.images && recipe.images.length > 1) {
      initializeImageCarousel();
    }
  } catch (error) {
    console.error('Error fetching recipe:', error);
    contentElement.innerHTML = `
      <div class="cookbook-error">
        <p>Error loading recipe preview.</p>
      </div>
    `;
  }
}

// Show import preview
async function showImportPreview(url, contentElement) {
  try {
    const preview = await sendMessage('getImportPreview', { url });
    
    contentElement.innerHTML = `
      <div class="cookbook-import-preview">
        <div class="cookbook-import-info">
          <h3>Recipe Import Available</h3>
          <p><strong>Extractor:</strong> ${escapeHtml(preview.extractorName)}</p>
          ${preview.capabilities ? `
            <div class="cookbook-capabilities">
              <p><strong>Capabilities:</strong></p>
              <ul>
                ${preview.capabilities.supportsIngredientGroups ? '<li>✓ Ingredient Groups</li>' : ''}
                ${preview.capabilities.supportsPreparationGroups ? '<li>✓ Preparation Steps</li>' : ''}
                ${preview.capabilities.supportsTimeExtraction ? '<li>✓ Time Extraction</li>' : ''}
                ${preview.capabilities.supportsDifficultyExtraction ? '<li>✓ Difficulty</li>' : ''}
                ${preview.capabilities.supportsImages ? '<li>✓ Images</li>' : ''}
              </ul>
            </div>
          ` : ''}
        </div>
        <button class="cookbook-import-btn" id="cookbook-import-btn">
          Import Recipe
        </button>
        <label class="cookbook-direct-import-label">
          <input type="checkbox" id="cookbook-direct-import" class="cookbook-direct-import-checkbox" />
          Direct import (extract JSON-LD from page)
        </label>
        <div class="cookbook-import-status" id="cookbook-import-status"></div>
      </div>
    `;
    
    // Add import button handler
    const importBtn = document.getElementById('cookbook-import-btn');
    const statusDiv = document.getElementById('cookbook-import-status');
    const directImportCheckbox = document.getElementById('cookbook-direct-import');
    
    importBtn.addEventListener('click', async () => {
      importBtn.disabled = true;
      importBtn.textContent = 'Importing...';
      statusDiv.innerHTML = '';
      
      try {
        const directMode = directImportCheckbox.checked;
        const importData = directMode
          ? await (async () => {
              const jsonLd = extractAllJsonLd();
              if (jsonLd === undefined || (Array.isArray(jsonLd) && jsonLd.length === 0)) {
                throw new Error('No JSON-LD found on this page.');
              }
              return sendMessage('importRecipeJsonLd', { jsonLd, sourceUrl: url });
            })()
          : await sendMessage('importRecipe', { url });
        
        // Show success message
        statusDiv.innerHTML = `
          <div class="cookbook-success">
            <p>✓ Recipe imported successfully!</p>
            ${importData.warnings && importData.warnings.length > 0 ? `
              <div class="cookbook-warnings">
                ${importData.warnings.map(w => `<p>⚠ ${escapeHtml(w)}</p>`).join('')}
              </div>
            ` : ''}
          </div>
        `;
        
        // Get the recipe URL and show preview
        if (importData.recipeId) {
          // First get the recipe URL
          try {
            const urlResult = await sendMessage('checkRecipeExists', { url });
            if (urlResult.exists) {
              // Show recipe preview with the imported recipe
              showRecipePreview(importData.recipeId, urlResult.data.url, contentElement);
            } else {
              // Fallback: try to construct URL or use recipeId
              const apiBaseUrl = await sendMessage('getApiBaseUrl');
              const fallbackUrl = apiBaseUrl ? `${apiBaseUrl}/rezept/${importData.recipeId}` : `#${importData.recipeId}`;
              showRecipePreview(importData.recipeId, fallbackUrl, contentElement);
            }
          } catch (error) {
            // Fallback: use recipeId to construct URL
            const apiBaseUrl = await sendMessage('getApiBaseUrl');
            const fallbackUrl = apiBaseUrl ? `${apiBaseUrl}/rezept/${importData.recipeId}` : `#${importData.recipeId}`;
            showRecipePreview(importData.recipeId, fallbackUrl, contentElement);
          }
        } else {
          // Fallback: reload after delay
          setTimeout(() => {
            checkRecipeExists(url, contentElement);
          }, 2000);
        }
        
      } catch (error) {
        console.error('Error importing recipe:', error);
        importBtn.disabled = false;
        importBtn.textContent = 'Import Recipe';
        statusDiv.innerHTML = `
          <div class="cookbook-error">
            <p>Error importing recipe. Please try again.</p>
          </div>
        `;
      }
    });
    
  } catch (error) {
    console.error('Error getting import preview:', error);
    contentElement.innerHTML = `
      <div class="cookbook-error">
        <p>Error loading import preview. This page may not contain a recipe.</p>
      </div>
    `;
  }
}

// Initialize image carousel
function initializeImageCarousel() {
  const images = document.querySelectorAll('.cookbook-image');
  const indicators = document.querySelectorAll('.cookbook-indicator');
  const prevBtn = document.getElementById('cookbook-prev');
  const nextBtn = document.getElementById('cookbook-next');
  
  let currentIndex = 0;
  
  function showImage(index) {
    images.forEach((img, i) => {
      img.classList.toggle('active', i === index);
    });
    indicators.forEach((ind, i) => {
      ind.classList.toggle('active', i === index);
    });
    currentIndex = index;
  }
  
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const newIndex = (currentIndex - 1 + images.length) % images.length;
      showImage(newIndex);
    });
  }
  
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const newIndex = (currentIndex + 1) % images.length;
      showImage(newIndex);
    });
  }
  
  indicators.forEach((ind, index) => {
    ind.addEventListener('click', () => {
      showImage(index);
    });
  });
}

// Show settings UI
async function showSettings(contentElement) {
  try {
    const currentUrl = await sendMessage('getApiBaseUrl');
    const currentTheme = await sendMessage('getTheme');
    
    contentElement.innerHTML = `
      <div class="cookbook-settings">
        <h3>CookBook Settings</h3>
        <div class="cookbook-settings-form">
          <label for="cookbook-api-url">API Base URL:</label>
          <input 
            type="text" 
            id="cookbook-api-url" 
            placeholder="https://example.com" 
            value="${currentUrl ? escapeHtml(currentUrl) : ''}"
            class="cookbook-url-input"
          />
          <p class="cookbook-settings-hint">Enter the base URL of your CookBook application</p>
          
          <label for="cookbook-theme">Theme:</label>
          <select id="cookbook-theme" class="cookbook-theme-select">
            <option value="light" ${currentTheme === 'light' ? 'selected' : ''}>Light</option>
            <option value="dark" ${currentTheme === 'dark' ? 'selected' : ''}>Dark</option>
            <option value="auto" ${currentTheme === 'auto' ? 'selected' : ''}>Auto</option>
          </select>
          <p class="cookbook-settings-hint">Choose the color theme for the sidebar</p>
          
          <div class="cookbook-settings-actions">
            <button class="cookbook-save-btn" id="cookbook-save-settings">Save</button>
            <button class="cookbook-cancel-btn" id="cookbook-cancel-settings">Cancel</button>
          </div>
          <div class="cookbook-settings-status" id="cookbook-settings-status"></div>
        </div>
      </div>
    `;
    
    const saveBtn = document.getElementById('cookbook-save-settings');
    const cancelBtn = document.getElementById('cookbook-cancel-settings');
    const urlInput = document.getElementById('cookbook-api-url');
    const statusDiv = document.getElementById('cookbook-settings-status');
    
    saveBtn.addEventListener('click', async () => {
      let url = urlInput.value.trim();
      
      if (!url) {
        statusDiv.innerHTML = '<div class="cookbook-error"><p>Please enter a URL</p></div>';
        return;
      }
      
      // Validate URL format and normalize
      try {
        const baseUrl = new URL(url);
        // Remove trailing slash if present and reconstruct URL
        url = baseUrl.origin + baseUrl.pathname.replace(/\/$/, '');
      } catch (e) {
        statusDiv.innerHTML = '<div class="cookbook-error"><p>Please enter a valid URL</p></div>';
        return;
      }
      
      saveBtn.disabled = true;
      saveBtn.textContent = 'Testing...';
      statusDiv.innerHTML = '<div class="cookbook-loading">Testing API connection...</div>';
      
      try {
        // Get theme value and save it
        const themeSelect = document.getElementById('cookbook-theme');
        const theme = themeSelect.value;
        await sendMessage('setTheme', { theme });
        await applyTheme();
        
        // Test the health endpoint first
        const healthResult = await sendMessage('testApiHealth', { url });
        
        if (!healthResult.healthy) {
          statusDiv.innerHTML = `
            <div class="cookbook-success">
              <p><strong>Settings saved!</strong></p>
            </div>
            <div class="cookbook-error" style="margin-top: 12px;">
              <p><strong>API Health Check Failed</strong></p>
              <p>Status: ${escapeHtml(healthResult.status || 'unknown')}</p>
              <p>Database: ${escapeHtml(healthResult.database || 'unknown')}</p>
              ${healthResult.error ? `<p>Error: ${escapeHtml(healthResult.error)}</p>` : ''}
              <p style="margin-top: 8px; font-size: 12px;">The URL was saved, but the API appears to be unhealthy.</p>
            </div>
          `;
          // Still save the URL even if unhealthy, but warn the user
          await sendMessage('setApiBaseUrl', { url });
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save';
          return;
        }
        
        // Health check passed, save the URL
        await sendMessage('setApiBaseUrl', { url });
        statusDiv.innerHTML = `
          <div class="cookbook-success">
            <p><strong>✓ API Connection Successful!</strong></p>
            <p>Status: ${escapeHtml(healthResult.status)}</p>
            <p>Database: ${escapeHtml(healthResult.database)}</p>
            ${healthResult.stats ? `
              <p style="margin-top: 8px; font-size: 12px;">
                Recipes: ${healthResult.stats.recipes || 0} | 
                Shopping Lists: ${healthResult.stats.shoppingLists || 0}
              </p>
            ` : ''}
          </div>
        `;
        
        // Reload the recipe check after a short delay
        setTimeout(() => {
          const currentUrl = window.location.href;
          checkRecipeExists(currentUrl, contentElement);
        }, 1500);
      } catch (error) {
        statusDiv.innerHTML = `
          <div class="cookbook-error">
            <p><strong>Connection Test Failed</strong></p>
            <p>${escapeHtml(error.message)}</p>
            <p style="margin-top: 8px; font-size: 12px;">Please verify the URL is correct and the API is accessible.</p>
          </div>
        `;
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save';
      }
    });
    
    cancelBtn.addEventListener('click', async () => {
      const apiBaseUrl = await sendMessage('getApiBaseUrl');
      if (apiBaseUrl) {
        const currentUrl = window.location.href;
        checkRecipeExists(currentUrl, contentElement);
      } else {
        contentElement.innerHTML = `
          <div class="cookbook-error">
            <p>Please configure the API base URL to use the extension.</p>
          </div>
        `;
      }
    });
    
    // Allow Enter key to save
    urlInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        saveBtn.click();
      }
    });
    
  } catch (error) {
    contentElement.innerHTML = `
      <div class="cookbook-error">
        <p>Error loading settings: ${escapeHtml(error.message)}</p>
      </div>
    `;
  }
}

// Utility function to escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Main execution
(function() {
  // Wait for page to be fully loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      const recipe = detectRecipeJSON();
      if (recipe) {
        injectSidebar();
      }
    });
  } else {
    const recipe = detectRecipeJSON();
    if (recipe) {
      injectSidebar();
    }
  }
  
  // Also check for dynamically loaded content
  const observer = new MutationObserver(() => {
    if (!document.getElementById('cookbook-sidebar')) {
      const recipe = detectRecipeJSON();
      if (recipe) {
        injectSidebar();
      }
    }
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
})();

