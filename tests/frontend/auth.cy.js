// Assuming a React application with a registration form at /register
// and a dashboard/chat page at /chat or /dashboard after successful login.

describe('User Registration', () => {
  beforeEach(() => {
    // Visit the registration page before each test
    cy.visit('/register');
  });

  it('should successfully register a new user and redirect to the chat page', () => {
    // Intercept the registration API call
    cy.intercept('POST', '/api/auth/register', {
      statusCode: 201,
      body: {
        token: 'mock_jwt_token',
        user: {
          id: 'newuser123',
          username: 'newuser',
          email: 'new@example.com'
        },
      },
    }).as('registerRequest');

    // Fill out the registration form
    cy.get('input[name="username"]').type('newuser');
    cy.get('input[name="email"]').type('new@example.com');
    cy.get('input[name="password"]').type('SecurePassword123!');
    cy.get('button[type="submit"]').click();

    // Assert the API call was made
    cy.wait('@registerRequest').its('request.body').should('deep.include', {
      username: 'newuser',
      email: 'new@example.com',
      password: 'SecurePassword123!',
    });

    // Assert redirection to the chat/dashboard page
    cy.url().should('include', '/chat');
    // Assert a success message or presence of chat UI elements
    cy.contains('Welcome, newuser!').should('be.visible');
  });

  it('should display an error message for an existing username', () => {
    // Intercept the registration API call with an error response
    cy.intercept('POST', '/api/auth/register', {
      statusCode: 409,
      body: {
        message: 'Username already taken.'
      },
    }).as('registerError');

    // Fill out the form with an existing username
    cy.get('input[name="username"]').type('existinguser');
    cy.get('input[name="email"]').type('another@example.com');
    cy.get('input[name="password"]').type('Password123!');
    cy.get('button[type="submit"]').click();

    // Assert the API call was made
    cy.wait('@registerError');

    // Assert that an error message is displayed
    cy.contains('Username already taken.').should('be.visible');
    // Assert that the user is still on the registration page
    cy.url().should('include', '/register');
  });

  it('should display validation errors for invalid input', () => {
    // Do not intercept, let the frontend validation handle it first, or mock a 400 from backend.
    // For this test, we'll assume frontend validation is present.

    // Try to submit with an invalid email
    cy.get('input[name="username"]').type('invalidtest');
    cy.get('input[name="email"]').type('invalid-email');
    cy.get('input[name="password"]').type('Password123!');
    cy.get('button[type="submit"]').click();

    // Assert validation message for email
    cy.contains('Please enter a valid email address.').should('be.visible');

    // Clear email and try with a weak password
    cy.get('input[name="email"]').clear().type('valid@example.com');
    cy.get('input[name="password"]').clear().type('weak');
    cy.get('button[type="submit"]').click();

    // Assert validation message for password
    cy.contains('Password must be at least 8 characters long and include a number and special character.').should('be.visible');
  });

  it('should disable the submit button if required fields are empty', () => {
    // Initially, the button should be disabled if fields are empty (assuming client-side validation)
    cy.get('button[type="submit"]').should('be.disabled');

    // Fill only username
    cy.get('input[name="username"]').type('partialuser');
    cy.get('button[type="submit"]').should('be.disabled');

    // Fill username and email
    cy.get('input[name="email"]').type('partial@example.com');
    cy.get('button[type="submit"]').should('be.disabled');

    // Fill all fields with valid data, button should become enabled
    cy.get('input[name="password"]').type('ValidPassword123!');
    cy.get('button[type="submit"]').should('not.be.disabled');
  });
});
