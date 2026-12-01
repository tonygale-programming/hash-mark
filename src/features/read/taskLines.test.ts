import { applyChange, isNoOp, taskChange } from './taskLines';

function setTask(markdown: string, line: number, done: boolean): string | null {
  const change = taskChange(markdown, line, done);
  return change ? applyChange(markdown, change) : null;
}

describe('taskChange', () => {
  const doc = [
    '# Plans',
    '',
    '- [ ] Pack',
    '  1. [x] Book train',
    '> - [ ] Quoted',
    '* [X] Star',
  ].join('\n');

  it('ticks and unticks the task on a line', () => {
    expect(setTask(doc, 3, true)).toContain('- [x] Pack');
    expect(setTask(doc, 4, false)).toContain('  1. [ ] Book train');
    expect(setTask(doc, 5, true)).toContain('> - [x] Quoted');
    expect(setTask(doc, 6, false)).toContain('* [ ] Star');
  });

  it('changes only that one character', () => {
    expect(setTask(doc, 3, true)).toBe(doc.replace('- [ ] Pack', '- [x] Pack'));
  });

  it('does nothing on lines that are not tasks', () => {
    expect(taskChange(doc, 1, true)).toBeNull();
    expect(taskChange(doc, 2, true)).toBeNull();
    expect(taskChange('[ ] not a list item', 1, true)).toBeNull();
    expect(taskChange(doc, 99, true)).toBeNull();
  });

  it('knows when the task is already in that state', () => {
    expect(isNoOp(doc, taskChange(doc, 4, true)!)).toBe(true);
    expect(isNoOp(doc, taskChange(doc, 3, true)!)).toBe(false);
  });
});
