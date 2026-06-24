import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// 1. Create Theme Context
const ThemeContext = createContext();

// 2. Custom Hook for Theme Management
const useTheme = () => {
  return useContext(ThemeContext);
};

// 3. Theme Provider Component
const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    // Initialize theme from localStorage or system preference
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      return savedTheme;
    }
    // Check system preference only if no theme is saved
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    // Apply theme class to HTML and body elements
    const root = window.document.documentElement;
    const body = window.document.body;

    // Remove existing theme classes
    root.classList.remove('light', 'dark');
    body.classList.remove('light', 'dark');

    // Add the current theme class
    root.classList.add(theme);
    body.classList.add(theme);

    // Persist theme preference
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

// --- Placeholder Components for UI Structure ---

const Header = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="flex items-center justify-between p-4 bg-card-light dark:bg-card-dark border-b border-border-light dark:border-border-dark shadow-sm">
      <h1 className="text-2xl font-bold text-primary-light dark:text-primary-dark">Real-time Chat</h1>
      <div className="flex items-center space-x-4">
        {/* User Info Placeholder */}
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-secondary-light dark:bg-secondary-dark flex items-center justify-center text-white text-sm font-semibold">JD</div>
          <span className="text-text-light dark:text-text-dark hidden md:block">John Doe</span>
        </div>

        {/* Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-full bg-background-light dark:bg-background-dark hover:bg-border-light dark:hover:bg-border-dark transition-colors duration-200"
          aria-label="Toggle dark mode"
        >
          {theme === 'dark' ? (
            <svg className="w-6 h-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h1M3 12H2m15.325-7.757l.707-.707M6.025 18.757l-.707.707M18.757 6.025l.707-.707M5.243 18.757l-.707-.707M12 17a5 5 0 100-10 5 5 0 000 10z"></path>
            </svg>
          ) : (
            <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>
            </svg>
          )}
        </button>
      </div>
    </header>
  );
};

const Sidebar = () => {
  const chatRooms = [
    { id: 'general', name: 'General Chat', type: 'room', active: true },
    { id: 'random', name: 'Random', type: 'room' },
    { id: 'react-devs', name: 'React Devs', type: 'room' },
  ];

  const directMessages = [
    { id: 'alice', name: 'Alice', status: 'online' },
    { id: 'bob', name: 'Bob', status: 'offline' },
    { id: 'charlie', name: 'Charlie', status: 'online' },
  ];

  const getStatusColor = (status) => {
    return status === 'online' ? 'bg-success' : 'bg-text-secondary-light dark:bg-text-secondary-dark';
  };

  return (
    <aside className="w-64 bg-card-light dark:bg-card-dark border-r border-border-light dark:border-border-dark flex flex-col h-full overflow-y-auto">
      <div className="p-4 border-b border-border-light dark:border-border-dark">
        <h2 className="text-lg font-semibold text-text-light dark:text-text-dark">Chats</h2>
      </div>
      <nav className="flex-1 overflow-y-auto">
        <div className="p-4">
          <h3 className="text-sm font-medium text-text-secondary-light dark:text-text-secondary-dark mb-2">Channels</h3>
          <ul>
            {chatRooms.map((room) => (
              <li key={room.id} className="mb-1">
                <a
                  href="#"
                  className={`block p-2 rounded-md transition-colors duration-200 ${
                    room.active
                      ? 'bg-primary-light text-white'
                      : 'text-text-light dark:text-text-dark hover:bg-border-light dark:hover:bg-border-dark'
                  }`}
                >
                  # {room.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-4 border-t border-border-light dark:border-border-dark">
          <h3 className="text-sm font-medium text-text-secondary-light dark:text-text-secondary-dark mb-2">Direct Messages</h3>
          <ul>
            {directMessages.map((user) => (
              <li key={user.id} className="mb-1">
                <a
                  href="#"
                  className="flex items-center p-2 rounded-md text-text-light dark:text-text-dark hover:bg-border-light dark:hover:bg-border-dark transition-colors duration-200"
                >
                  <span className={`w-2 h-2 rounded-full mr-2 ${getStatusColor(user.status)}`}></span>
                  {user.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </aside>
  );
};

const ChatArea = () => {
  const messages = [
    { id: 1, user: 'Alice', text: 'Hey everyone, how is it going?', timestamp: '10:00 AM', self: false },
    { id: 2, user: 'John Doe', text: 'Pretty good, Alice! Just working on the chat app.', timestamp: '10:01 AM', self: true },
    { id: 3, user: 'Charlie', text: 'Yeah, it\'s looking great so far!', timestamp: '10:02 AM', self: false },
    { id: 4, user: 'Alice', text: 'Nice! I like the dark mode implementation.', timestamp: '10:03 AM', self: false },
    { id: 5, user: 'John Doe', text: 'Thanks! We tried to make it sleek and responsive.', timestamp: '10:04 AM', self: true },
  ];

  return (
    <main className="flex-1 flex flex-col bg-background-light dark:bg-background-dark h-full">
      <div className="p-4 border-b border-border-light dark:border-border-dark">
        <h2 className="text-xl font-semibold text-text-light dark:text-text-dark"># General Chat</h2>
        <p className="text-sm text-text-secondary-light dark:text-text-secondary-dark">3 members online</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.self ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-xs md:max-w-md p-3 rounded-lg shadow-md ${
                message.self
                  ? 'bg-primary-light text-white'
                  : 'bg-card-light dark:bg-card-dark text-text-light dark:text-text-dark'
              }`}
            >
              {!message.self && <p className="font-semibold text-sm mb-1">{message.user}</p>}
              <p className="text-sm">{message.text}</p>
              <span className={`block text-xs mt-1 ${message.self ? 'text-indigo-100' : 'text-text-secondary-light dark:text-text-secondary-dark'}`}>
                {message.timestamp}
              </span>
            </div>
          </div>
        ))}
        {/* Typing indicator placeholder */}
        <div className="flex justify-start items-center text-text-secondary-light dark:text-text-secondary-dark text-sm italic">
          <span className="w-2 h-2 rounded-full bg-text-secondary-light dark:bg-text-secondary-dark animate-pulse mr-1"></span>
          Alice is typing...
        </div>
      </div>

      <div className="p-4 border-t border-border-light dark:border-border-dark bg-card-light dark:bg-card-dark">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            placeholder="Type your message..."
            className="flex-1 p-3 rounded-lg border border-border-light dark:border-border-dark bg-background-light dark:bg-background-dark text-text-light dark:text-text-dark focus:outline-none focus:ring-2 focus:ring-primary-light dark:focus:ring-primary-dark"
          />
          <button className="p-3 rounded-lg bg-primary-light dark:bg-primary-dark text-white font-semibold hover:bg-primary-dark dark:hover:bg-primary-light transition-colors duration-200">
            Send
          </button>
        </div>
      </div>
    </main>
  );
};

// 4. Main App Component
function App() {
  return (
    <ThemeProvider>
      <div className="flex flex-col h-screen overflow-hidden">
        <Header />
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <ChatArea />
        </div>
      </div>
    </ThemeProvider>
  );
}

export default App;
