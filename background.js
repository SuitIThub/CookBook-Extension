// Background service worker for API calls
// This avoids CORS issues since service workers have host_permissions

// Get API base URL from storage
async function getApiBaseUrl() {
  const result = await chrome.storage.sync.get(['apiBaseUrl']);
  return result.apiBaseUrl || null;
}

// Save API base URL to storage
async function setApiBaseUrl(url) {
  await chrome.storage.sync.set({ apiBaseUrl: url });
}

// Get theme preference from storage
async function getTheme() {
  const result = await chrome.storage.sync.get(['theme']);
  return result.theme || 'light';
}

// Save theme preference to storage
async function setTheme(theme) {
  await chrome.storage.sync.set({ theme });
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getApiBaseUrl') {
    getApiBaseUrl()
      .then(url => sendResponse({ success: true, data: url }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'setApiBaseUrl') {
    setApiBaseUrl(request.url)
      .then(() => sendResponse({ success: true }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'testApiHealth') {
    testApiHealth(request.url)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'getTheme') {
    getTheme()
      .then(theme => sendResponse({ success: true, data: theme }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'setTheme') {
    setTheme(request.theme)
      .then(() => sendResponse({ success: true }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'checkRecipeExists') {
    checkRecipeExists(request.url)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Indicates we will send a response asynchronously
  }
  
  if (request.action === 'getRecipe') {
    getRecipe(request.recipeId)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'getImportPreview') {
    getImportPreview(request.url)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'importRecipe') {
    importRecipe(request.url)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'importRecipeJsonLd') {
    importRecipeJsonLd(request.jsonLd, request.sourceUrl)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  return false;
});

// Check if recipe exists
async function checkRecipeExists(url) {
  const apiBaseUrl = await getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('API base URL not configured');
  }
  
  try {
    const response = await fetch(`${apiBaseUrl}/api/recipes?url=${encodeURIComponent(url)}`);
    
    if (response.ok) {
      const data = await response.json();
      return { exists: true, data };
    } else if (response.status === 404) {
      return { exists: false };
    } else {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
  } catch (error) {
    throw new Error(`Failed to check recipe: ${error.message}`);
  }
}

// Get recipe by ID
async function getRecipe(recipeId) {
  const apiBaseUrl = await getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('API base URL not configured');
  }
  
  try {
    const response = await fetch(`${apiBaseUrl}/api/recipes?id=${recipeId}`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    throw new Error(`Failed to fetch recipe: ${error.message}`);
  }
}

// Get import preview
async function getImportPreview(url) {
  const apiBaseUrl = await getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('API base URL not configured');
  }
  
  try {
    const response = await fetch(`${apiBaseUrl}/api/recipes/import/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url }),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    throw new Error(`Failed to get import preview: ${error.message}`);
  }
}

// Import recipe
async function importRecipe(url) {
  const apiBaseUrl = await getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('API base URL not configured');
  }
  
  try {
    const response = await fetch(`${apiBaseUrl}/api/recipes/import/url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url }),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    throw new Error(`Failed to import recipe: ${error.message}`);
  }
}

// Import recipe from JSON-LD (direct mode)
async function importRecipeJsonLd(jsonLd, sourceUrl) {
  const apiBaseUrl = await getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('API base URL not configured');
  }
  
  try {
    const body = sourceUrl != null ? { jsonLd, sourceUrl } : { jsonLd };
    const response = await fetch(`${apiBaseUrl}/api/recipes/import/json-ld`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    throw new Error(`Failed to import recipe: ${error.message}`);
  }
}

// Test API health endpoint
async function testApiHealth(apiBaseUrl) {
  try {
    const response = await fetch(`${apiBaseUrl}/api/health`);
    
    if (response.status === 200) {
      const data = await response.json();
      return {
        healthy: true,
        status: data.status,
        database: data.database,
        stats: data.stats,
        message: 'API is healthy and connected'
      };
    } else if (response.status === 503) {
      const data = await response.json();
      return {
        healthy: false,
        status: data.status,
        database: data.database,
        error: data.error,
        message: 'API is unhealthy'
      };
    } else {
      throw new Error(`Unexpected status code: ${response.status}`);
    }
  } catch (error) {
    // Network errors or other issues
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      throw new Error('Cannot reach the API. Please check the URL and ensure the server is running.');
    }
    throw new Error(`Health check failed: ${error.message}`);
  }
}

