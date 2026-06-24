// Assuming a React application with a dark mode toggle and system preference detection.

describe('User Interface (UI) & Experience (UX)', () => {
  beforeEach(() => {
    // Ensure local storage is cleared to prevent persisted theme from affecting tests
    cy.clearLocalStorage();
  });

  describe('Dark Mode Toggle', () => {
    it('should apply dark mode by default if system preference is dark', () => {
      // Mock system preference to dark mode
      cy.window().then((win) => {
        cy.stub(win, 'matchMedia')
          .withArgs('(prefers-color-scheme: dark)')
          .returns({
            matches: true,
            addEventListener: () => {},
            removeEventListener: () => {},
          });
      });

      cy.visit('/'); // Visit the application's root or any page

      // Assert that the body or a main container has the dark mode class/styles
      cy.get('body').should('have.class', 'dark');
      // Or check specific element styles if using TailwindCSS directly
      cy.get('body').should('have.css', 'background-color', 'rgb(26, 32, 44)'); // Example dark background color
      cy.get('h1').should('have.css', 'color', 'rgb(255, 255, 255)'); // Example dark text color
    });

    it('should apply light mode by default if system preference is light', () => {
      // Mock system preference to light mode
      cy.window().then((win) => {
        cy.stub(win, 'matchMedia')
          .withArgs('(prefers-color-scheme: dark)')
          .returns({
            matches: false,
            addEventListener: () => {},
            removeEventListener: () => {},
          });
      });

      cy.visit('/');

      // Assert that the body or main container has light mode class/styles
      cy.get('body').should('not.have.class', 'dark');
      cy.get('body').should('have.css', 'background-color', 'rgb(255, 255, 255)'); // Example light background color
      cy.get('h1').should('have.css', 'color', 'rgb(0, 0, 0)'); // Example light text color
    });

    it('should toggle between light and dark mode when the button is clicked', () => {
      // Start in light mode (default or mock system preference to light)
      cy.window().then((win) => {
        cy.stub(win, 'matchMedia')
          .withArgs('(prefers-color-scheme: dark)')
          .returns({
            matches: false,
            addEventListener: () => {},
            removeEventListener: () => {},
          });
      });
      cy.visit('/');
      cy.get('body').should('not.have.class', 'dark');

      // Click the dark mode toggle button (assuming it has a data-cy attribute)
      cy.get('[data-cy="theme-toggle"]').click();

      // Assert that the UI switches to dark mode
      cy.get('body').should('have.class', 'dark');
      cy.get('body').should('have.css', 'background-color', 'rgb(26, 32, 44)');

      // Click again to switch back to light mode
      cy.get('[data-cy="theme-toggle"]').click();

      // Assert that the UI switches back to light mode
      cy.get('body').should('not.have.class', 'dark');
      cy.get('body').should('have.css', 'background-color', 'rgb(255, 255, 255)');
    });

    it('should persist the selected theme preference across sessions', () => {
      // Start in light mode
      cy.window().then((win) => {
        cy.stub(win, 'matchMedia')
          .withArgs('(prefers-color-scheme: dark)')
          .returns({
            matches: false,
            addEventListener: () => {},
            removeEventListener: () => {},
          });
      });
      cy.visit('/');
      cy.get('body').should('not.have.class', 'dark');

      // Switch to dark mode
      cy.get('[data-cy="theme-toggle"]').click();
      cy.get('body').should('have.class', 'dark');

      // Reload the page
      cy.reload();

      // Assert that dark mode is still applied (preference was persisted)
      cy.get('body').should('have.class', 'dark');
      cy.get('body').should('have.css', 'background-color', 'rgb(26, 32, 44)');

      // Switch back to light mode
      cy.get('[data-cy="theme-toggle"]').click();
      cy.get('body').should('not.have.class', 'dark');

      // Reload the page again
      cy.reload();

      // Assert that light mode is still applied
      cy.get('body').should('not.have.class', 'dark');
      cy.get('body').should('have.css', 'background-color', 'rgb(255, 255, 255)');
    });
  });

  // Additional UI/UX tests could go here, e.g., for responsive design, minimalist aesthetic.
  describe('Responsive Design', () => {
    it('should adapt layout for mobile screens', () => {
      cy.viewport('iphone-x'); // Set viewport to a common mobile size
      cy.visit('/');

      // Assert that certain elements are hidden or rearranged for mobile
      // Example: A sidebar might be hidden or become a hamburger menu
      cy.get('[data-cy="sidebar"]').should('not.be.visible');
      cy.get('[data-cy="hamburger-menu"]').should('be.visible');

      // Assert that chat input and messages are still usable
      cy.get('[data-cy="message-input"]').should('be.visible');
      cy.get('[data-cy="chat-messages"]').should('be.visible');
    });

    it('should adapt layout for desktop screens', () => {
      cy.viewport('macbook-15'); // Set viewport to a common desktop size
      cy.visit('/');

      // Assert that elements are visible and laid out for desktop
      cy.get('[data-cy="sidebar"]').should('be.visible');
      cy.get('[data-cy="hamburger-menu"]').should('not.be.visible');
      cy.get('[data-cy="message-input"]').should('be.visible');
    });
  });
});
