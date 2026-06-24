// Assuming a React application with a chat interface at /chat/:roomId or /dm/:userId
// and WebSocket communication handled by a client-side library (e.g., Socket.IO client).

describe('Chat Functionality', () => {
  const roomId = 'general-chat';
  const userA = {
    id: 'userA',
    username: 'Alice'
  };
  const userB = {
    id: 'userB',
    username: 'Bob'
  };

  beforeEach(() => {
    // Mock authentication and navigate to a chat room
    cy.login(userA.username, 'Password123!'); // Custom command to handle login and set token
    cy.visit(`/chat/${roomId}`);

    // Intercept API calls for message history
    cy.intercept('GET', `/api/chat/${roomId}/messages*`, {
      statusCode: 200,
      body: {
        messages: [],
      },
    }).as('getMessages');

    // Mock WebSocket connection
    // This is a simplified mock. In a real app, you'd mock the Socket.IO client or similar.
    // For Cypress, we can simulate events coming from the server.
    cy.window().then((win) => {
      win.mockSocket = {
        emit: cy.stub().as('socketEmit'),
        on: cy.stub().as('socketOn'),
        off: cy.stub().as('socketOff'),
        connect: cy.stub().as('socketConnect'),
        disconnect: cy.stub().as('socketDisconnect'),
      };
      // Simulate the socket being connected
      win.mockSocket.on.withArgs('connect').callsFake((event, callback) => callback());
      // Simulate the socket being available globally or passed via context
      // This requires your app to expose the socket for testing or use a mockable wrapper.
    });
  });

  // Helper to simulate a message received from the server
  const simulateIncomingMessage = (message) => {
    cy.window().then((win) => {
      const messageHandler = win.mockSocket.on.withArgs('chatMessage').args[0][1];
      if (messageHandler) {
        messageHandler(message);
      }
    });
  };

  // Helper to simulate a typing event received from the server
  const simulateIncomingTypingEvent = (event) => {
    cy.window().then((win) => {
      const typingHandler = win.mockSocket.on.withArgs('typing').args[0][1];
      if (typingHandler) {
        typingHandler(event);
      }
    });
  };

  describe('Real-time Message Sending', () => {
    it('should send a message and display it in the chat window', () => {
      const messageContent = 'Hello, chat room!';

      // Ensure the chat input and send button are visible
      cy.get('[data-cy="message-input"]').should('be.visible');
      cy.get('[data-cy="send-button"]').should('be.visible');

      // Type a message
      cy.get('[data-cy="message-input"]').type(messageContent);

      // Click the send button
      cy.get('[data-cy="send-button"]').click();

      // Assert that the socket.emit was called with the correct message
      cy.get('@socketEmit').should('have.been.calledWith', 'chatMessage', {
        roomId,
        content: messageContent,
      });

      // Simulate the message being received back from the server (for self-display)
      simulateIncomingMessage({
        id: 'msg1',
        roomId,
        sender: userA,
        content: messageContent,
        timestamp: new Date().toISOString(),
      });

      // Assert the message appears in the chat window
      cy.get('[data-cy="chat-messages"]').contains(messageContent).should('be.visible');
      cy.get('[data-cy="chat-messages"]').contains(userA.username).should('be.visible');

      // Assert the input field is cleared
      cy.get('[data-cy="message-input"]').should('have.value', '');
    });

    it('should send a message by pressing Enter', () => {
      const messageContent = 'Message via Enter key!';

      cy.get('[data-cy="message-input"]').type(`${messageContent}{enter}`);

      cy.get('@socketEmit').should('have.been.calledWith', 'chatMessage', {
        roomId,
        content: messageContent,
      });

      simulateIncomingMessage({
        id: 'msg2',
        roomId,
        sender: userA,
        content: messageContent,
        timestamp: new Date().toISOString(),
      });

      cy.get('[data-cy="chat-messages"]').contains(messageContent).should('be.visible');
      cy.get('[data-cy="message-input"]').should('have.value', '');
    });

    it('should disable send button for empty messages', () => {
      cy.get('[data-cy="message-input"]').should('have.value', '');
      cy.get('[data-cy="send-button"]').should('be.disabled');

      cy.get('[data-cy="message-input"]').type('Some content');
      cy.get('[data-cy="send-button"]').should('not.be.disabled');

      cy.get('[data-cy="message-input"]').clear();
      cy.get('[data-cy="send-button"]').should('be.disabled');
    });
  });

  describe('Typing Indicator', () => {
    it('should show a typing indicator when another user starts typing', () => {
      // Simulate User B starting to type
      simulateIncomingTypingEvent({
        roomId,
        userId: userB.id,
        username: userB.username,
        isTyping: true,
      });

      // Assert that the typing indicator for User B is visible
      cy.get('[data-cy="typing-indicator"]').contains(`${userB.username} is typing...`).should('be.visible');
    });

    it('should hide the typing indicator when another user stops typing', () => {
      // First, simulate User B starting to type
      simulateIncomingTypingEvent({
        roomId,
        userId: userB.id,
        username: userB.username,
        isTyping: true,
      });
      cy.get('[data-cy="typing-indicator"]').contains(`${userB.username} is typing...`).should('be.visible');

      // Then, simulate User B stopping typing
      simulateIncomingTypingEvent({
        roomId,
        userId: userB.id,
        username: userB.username,
        isTyping: false,
      });

      // Assert that the typing indicator is no longer visible
      cy.get('[data-cy="typing-indicator"]').should('not.exist');
    });

    it('should hide the typing indicator after a message is sent by the other user', () => {
      // Simulate User B starting to type
      simulateIncomingTypingEvent({
        roomId,
        userId: userB.id,
        username: userB.username,
        isTyping: true,
      });
      cy.get('[data-cy="typing-indicator"]').contains(`${userB.username} is typing...`).should('be.visible');

      // Simulate User B sending a message
      simulateIncomingMessage({
        id: 'msg3',
        roomId,
        sender: userB,
        content: 'Finished typing!',
        timestamp: new Date().toISOString(),
      });

      // Assert that the typing indicator is no longer visible
      cy.get('[data-cy="typing-indicator"]').should('not.exist');
    });

    it('should send a typing event when the user starts typing in the input field', () => {
      cy.get('[data-cy="message-input"]').type('a');

      // Assert that the socket.emit was called with the typing event
      cy.get('@socketEmit').should('have.been.calledWith', 'typing', {
        roomId,
        isTyping: true,
      });
    });

    it('should send a stop typing event after a delay when the user stops typing', () => {
      cy.get('[data-cy="message-input"]').type('hello');
      cy.get('@socketEmit').should('have.been.calledWith', 'typing', {
        roomId,
        isTyping: true,
      });

      // Wait for the debounce timeout (e.g., 3 seconds as per PRD)
      cy.wait(3500); // Wait a bit longer than the 3 seconds

      cy.get('@socketEmit').should('have.been.calledWith', 'typing', {
        roomId,
        isTyping: false,
      });
    });
  });

  describe('User Online/Offline Status', () => {
    beforeEach(() => {
      // Mock the API call for user list with status
      cy.intercept('GET', '/api/users*', {
        statusCode: 200,
        body: {
          users: [{
            id: userA.id,
            username: userA.username,
            isOnline: true
          }, {
            id: userB.id,
            username: userB.username,
            isOnline: true
          }, {
            id: 'userC',
            username: 'Charlie',
            isOnline: false
          }, ],
        },
      }).as('getUsers');

      // Reload the page to trigger user list fetch
      cy.visit(`/chat/${roomId}`);
      cy.wait('@getUsers');
    });

    it('should display "Online" status for connected users', () => {
      // Assuming a user list component is present, e.g., in a sidebar
      cy.get('[data-cy="user-list"]').should('be.visible');
      cy.get('[data-cy="user-list-item-Alice"]').find('[data-cy="status-indicator"]').should('have.class', 'online');
      cy.get('[data-cy="user-list-item-Bob"]').find('[data-cy="status-indicator"]').should('have.class', 'online');
    });

    it('should display "Offline" status for disconnected users', () => {
      cy.get('[data-cy="user-list-item-Charlie"]').find('[data-cy="status-indicator"]').should('have.class', 'offline');
    });

    it('should update user status in real-time when a user connects/disconnects', () => {
      // Simulate User B going offline
      cy.window().then((win) => {
        const statusUpdateHandler = win.mockSocket.on.withArgs('userStatusUpdate').args[0][1];
        if (statusUpdateHandler) {
          statusUpdateHandler({
            userId: userB.id,
            isOnline: false
          });
        }
      });

      cy.get('[data-cy="user-list-item-Bob"]').find('[data-cy="status-indicator"]').should('have.class', 'offline');

      // Simulate User B coming back online
      cy.window().then((win) => {
        const statusUpdateHandler = win.mockSocket.on.withArgs('userStatusUpdate').args[0][1];
        if (statusUpdateHandler) {
          statusUpdateHandler({
            userId: userB.id,
            isOnline: true
          });
        }
      });

      cy.get('[data-cy="user-list-item-Bob"]').find('[data-cy="status-indicator"]').should('have.class', 'online');
    });
  });

  describe('Message History Loading', () => {
    const mockInitialMessages = Array.from({
      length: 50
    }, (_, i) => ({
      id: `msg${i}`,
      roomId,
      sender: userB,
      content: `Old message ${i}`,
      timestamp: new Date(Date.now() - (50 - i) * 10000).toISOString(),
    }));

    const mockOlderMessages = Array.from({
      length: 20
    }, (_, i) => ({
      id: `older_msg${i}`,
      roomId,
      sender: userB,
      content: `Very old message ${i}`,
      timestamp: new Date(Date.now() - (70 - i) * 10000).toISOString(),
    }));

    it('should load the most recent X messages upon joining a chat', () => {
      cy.intercept('GET', `/api/chat/${roomId}/messages?limit=50&offset=0`, {
        statusCode: 200,
        body: {
          messages: mockInitialMessages,
        },
      }).as('getInitialMessages');

      cy.visit(`/chat/${roomId}`);
      cy.wait('@getInitialMessages');

      // Assert that 50 messages are displayed
      cy.get('[data-cy="chat-messages"] [data-cy="message-item"]').should('have.length', 50);
      // Assert the content of the first and last message
      cy.get('[data-cy="chat-messages"] [data-cy="message-item"]').first().contains('Old message 0');
      cy.get('[data-cy="chat-messages"] [data-cy="message-item"]').last().contains('Old message 49');
    });

    it('should load older messages when scrolling up or clicking "Load More"', () => {
      // Mock initial load
      cy.intercept('GET', `/api/chat/${roomId}/messages?limit=50&offset=0`, {
        statusCode: 200,
        body: {
          messages: mockInitialMessages,
        },
      }).as('getInitialMessages');

      // Mock subsequent load
      cy.intercept('GET', `/api/chat/${roomId}/messages?limit=20&offset=50`, {
        statusCode: 200,
        body: {
          messages: mockOlderMessages,
        },
      }).as('getOlderMessages');

      cy.visit(`/chat/${roomId}`);
      cy.wait('@getInitialMessages');

      // Simulate scrolling up or clicking a "Load More" button
      // Assuming a "Load More" button exists
      cy.get('[data-cy="load-more-messages-button"]').should('be.visible').click();

      cy.wait('@getOlderMessages');

      // Assert that the total number of messages has increased
      cy.get('[data-cy="chat-messages"] [data-cy="message-item"]').should('have.length', 70);
      // Assert that the oldest loaded message is now visible
      cy.get('[data-cy="chat-messages"] [data-cy="message-item"]').first().contains('Very old message 0');
    });

    it('should display a message when no history is available', () => {
      cy.intercept('GET', `/api/chat/${roomId}/messages*`, {
        statusCode: 200,
        body: {
          messages: [],
        },
      }).as('getEmptyMessages');

      cy.visit(`/chat/${roomId}`);
      cy.wait('@getEmptyMessages');

      cy.get('[data-cy="chat-messages"]').contains('No messages yet. Start the conversation!').should('be.visible');
    });
  });
});
