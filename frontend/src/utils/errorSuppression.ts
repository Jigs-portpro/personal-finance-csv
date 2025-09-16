// Suppress common browser extension errors that don't affect functionality
if (typeof window !== 'undefined') {
  const originalConsoleError = console.error;

  console.error = function(...args: any[]) {
    const message = args[0];

    // Suppress extension-related message channel errors
    if (typeof message === 'string' && (
      message.includes('A listener indicated an asynchronous response by returning true') ||
      message.includes('message channel closed before a response was received') ||
      message.includes('Extension context invalidated')
    )) {
      return; // Don't log these errors
    }

    // Log all other errors normally
    originalConsoleError.apply(console, args);
  };

  // Also handle unhandled promise rejections from extensions
  window.addEventListener('unhandledrejection', (event) => {
    const message = event.reason?.message || '';

    if (message.includes('message channel closed') ||
        message.includes('Extension context invalidated')) {
      event.preventDefault(); // Prevent the error from showing in console
    }
  });
}