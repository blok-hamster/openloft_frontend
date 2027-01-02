/** The layouts we show people. A test reads each one, so none can promise what does not work. */
export const DATA_FORMATS = [
    {
        name: 'Spreadsheet',
        file: 'openloft-example.csv',
        type: 'text/csv',
        about: 'Save it as CSV, with one message per row. The conversation_id column is only needed when the file holds several chats.',
        example: `conversation_id,role,content
1,user,"My name is Ada, and I live in Bristol."
1,assistant,Hello Ada. How can I help?
2,user,Where is my order?
2,assistant,It arrives on Friday.
`,
    },
    {
        name: 'JSON',
        file: 'openloft-example.json',
        type: 'application/json',
        about: 'One list of messages for each chat. JSON Lines files, with one chat per line, work too.',
        example: `[
  {
    "messages": [
      { "role": "user", "content": "My name is Ada, and I live in Bristol." },
      { "role": "assistant", "content": "Hello Ada. How can I help?" }
    ]
  },
  {
    "messages": [
      { "role": "user", "content": "Where is my order?" },
      { "role": "assistant", "content": "It arrives on Friday." }
    ]
  }
]
`,
    },
    {
        name: 'Text',
        file: 'openloft-example.txt',
        type: 'text/plain',
        about: 'Start each message with a name and a colon. A text file holds one chat.',
        example: `User: My name is Ada, and I live in Bristol.
Agent: Hello Ada. How can I help?
User: Where is my order?
Agent: It arrives on Friday.
`,
    },
];
