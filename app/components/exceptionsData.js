// A small Java program run line by line, to show how an exception travels. The trace
// is produced by running JavaScript functions that mirror the Java methods, using real
// try, catch and finally, and recording an event at every line. Nothing is typed in
// per scenario: the scenario only sets what readFile returns or throws.

export const SCENARIOS = [
  { id: 'ok', label: 'file reads fine', contents: '42' },
  { id: 'missing', label: 'file missing (IOException)', contents: null },
  { id: 'bad', label: 'file holds "abc" (NumberFormatException)', contents: 'abc' },
]

// The Java listing. catchNumber adds a second catch clause to main.
export function listing(catchNumber) {
  const lines = [
    ['m1', 'void main() {'],
    ['m2', '  try {'],
    ['m3', '    loadConfig();'],
    ['m4', '    print("loaded");'],
    ['m5', '  } catch (IOException e) {'],
    ['m6', '    print("using defaults");'],
  ]
  if (catchNumber) lines.push(['m5b', '  } catch (NumberFormatException e) {'], ['m6b', '    print("bad number, using defaults");'])
  lines.push(
    ['m7', '  }'],
    ['m8', '  print("done");'],
    ['m9', '}'],
    ['l1', 'void loadConfig() throws IOException {'],
    ['l2', '  open();'],
    ['l3', '  try {'],
    ['l4', '    String text = readFile();'],
    ['l5', '    parse(text);'],
    ['l6', '  } finally {'],
    ['l7', '    close();'],
    ['l8', '  }'],
    ['l9', '}'],
    ['r1', 'String readFile() throws IOException {'],
    ['r2', '  return contents;  // or throws IOException'],
    ['r3', '}'],
    ['p1', 'int parse(String text) {'],
    ['p2', '  return Integer.parseInt(text);'],
    ['p3', '}'],
  )
  return lines.map(([id, code]) => ({ id, code }))
}

class JavaException extends Error {
  constructor(type, message, checked) {
    super(message)
    this.type = type
    this.checked = checked
  }
}

// Run the program and return its events. Each event: the line, the call stack
// (outermost first), the output so far, and a note.
export function trace({ contents, catchNumber }) {
  const events = []
  const stack = []
  const output = []
  // unwinding: an exception is on its way up at this event
  const at = (line, note, unwinding = false) => events.push({ line, stack: [...stack], output: [...output], note, unwinding })

  const readFile = () => {
    stack.push('readFile')
    if (contents === null) {
      at('r2', 'readFile throws IOException: the file is missing.', true)
      stack.pop()
      throw new JavaException('IOException', 'config.txt (No such file or directory)', true)
    }
    at('r2', `readFile returns "${contents}".`)
    stack.pop()
    return contents
  }

  const parse = (text) => {
    stack.push('parse')
    if (!/^-?\d+$/.test(text)) {
      at('p2', `parseInt throws NumberFormatException: "${text}" is not a number.`, true)
      stack.pop()
      throw new JavaException('NumberFormatException', `For input string: "${text}"`, false)
    }
    at('p2', `parse returns ${Number(text)}.`)
    stack.pop()
    return Number(text)
  }

  const loadConfig = () => {
    stack.push('loadConfig')
    at('l2', 'open() runs.')
    let callLine = 'l4'
    let thrown = false
    try {
      at('l4', 'loadConfig calls readFile.')
      const text = readFile()
      callLine = 'l5'
      at('l5', 'loadConfig calls parse.')
      parse(text)
    } catch (e) {
      // loadConfig has no catch clause: note the unwinding, then let finally run
      thrown = true
      at(callLine, `${e.type} passes through loadConfig, which has no catch for it.`, true)
      throw e
    } finally {
      at('l7', thrown ? 'The finally block runs on the way out: close() is called before the exception leaves loadConfig.' : 'The finally block runs: close() is called either way.', thrown)
      stack.pop()
    }
  }

  const main = () => {
    stack.push('main')
    at('m2', 'main enters the try block.')
    try {
      at('m3', 'main calls loadConfig.')
      loadConfig()
      output.push('loaded')
      at('m4', 'loadConfig returned normally, so the rest of the try block runs.')
    } catch (e) {
      if (e.type === 'IOException') {
        output.push('using defaults')
        at('m6', 'catch (IOException e) matches, so main handles it and carries on.')
      } else if (catchNumber && e.type === 'NumberFormatException') {
        output.push('bad number, using defaults')
        at('m6b', 'catch (NumberFormatException e) matches, so main handles it and carries on.')
      } else {
        at('m5', `No catch clause in main matches ${e.type}, so it leaves main too.`, true)
        stack.pop()
        throw e
      }
    }
    output.push('done')
    at('m8', 'main finishes normally.')
    stack.pop()
  }

  try {
    main()
    return { events, crashed: null }
  } catch (e) {
    events.push({ line: null, stack: [], output: [...output], unwinding: true, note: `Uncaught: Exception in thread "main" ${e.type === 'IOException' ? 'java.io' : 'java.lang'}.${e.type}: ${e.message}` })
    return { events, crashed: e.type }
  }
}
