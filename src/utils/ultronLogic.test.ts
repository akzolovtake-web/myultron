import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_VFS,
  cleanTextForSpeech,
  executeVirtualTool,
  isDangerousPowerShell,
  isProtectedPath,
  matchFastCommand,
  normalizeMusicQuery,
  normalizeWinPath,
} from './ultronLogic';

test('isProtectedPath blocks Windows system directories', () => {
  assert.equal(isProtectedPath('C:\\Windows\\System32\\cmd.exe'), true);
  assert.equal(isProtectedPath('c:/program files/app/test.dll'), true);
  assert.equal(isProtectedPath('C:\\Program Files (x86)\\foo'), true);
  assert.equal(isProtectedPath('C:\\'), true);
  assert.equal(isProtectedPath('C:\\Users\\user\\Desktop\\temp.log'), false);
  assert.equal(isProtectedPath('C:\\Users\\user\\MyUltron\\notes.txt'), false);
});

test('isDangerousPowerShell detects destructive commands', () => {
  assert.equal(isDangerousPowerShell('Remove-Item C:\\Users\\user\\Desktop\\temp.log'), true);
  assert.equal(isDangerousPowerShell('rm -rf test'), true);
  assert.equal(isDangerousPowerShell('Format-Volume -DriveLetter D'), true);
  assert.equal(isDangerousPowerShell('reg delete HKLM\\Software\\Test'), true);
  assert.equal(isDangerousPowerShell('Get-Date'), false);
  assert.equal(isDangerousPowerShell('Get-Process'), false);
});

test('normalizeMusicQuery transliterates common Cyrillic artist names', () => {
  assert.equal(normalizeMusicQuery('Лана Дел Рей Summertime Sadness'), 'Lana Del Rey Summertime Sadness');
  assert.equal(normalizeMusicQuery('уикенд Blinding Lights'), 'The Weeknd Blinding Lights');
  assert.equal(normalizeMusicQuery('Arctic Monkeys'), 'Arctic Monkeys');
});

test('matchFastCommand handles mixed RU/EN app and music shortcuts', () => {
  const wa = matchFastCommand('открой ватсап');
  assert.ok(wa);
  assert.equal(wa.tool, 'open_app');
  assert.equal(wa.arg, 'WhatsApp');

  const direct = matchFastCommand('дискорд');
  assert.ok(direct);
  assert.equal(direct.arg, 'Discord');

  const music = matchFastCommand('поставь музыку Лана Дел Рей');
  assert.ok(music);
  assert.equal(music.tool, 'play_music');
  assert.equal(music.arg, 'Lana Del Rey');

  assert.equal(matchFastCommand('включи свет на кухне'), null);
  assert.equal(matchFastCommand('открой файл readme и прочитай'), null);
});

test('executeVirtualTool blocks deletion of protected paths and recycles user files', () => {
  const blocked = executeVirtualTool(
    'delete_file',
    { path: 'C:\\Windows\\System32\\cmd.exe' },
    INITIAL_VFS,
    [],
  );
  assert.equal(blocked.logKind, 'blocked');
  assert.equal(blocked.updatedTrash.length, 0);

  const deleted = executeVirtualTool(
    'delete_file',
    { path: 'C:\\Users\\user\\Desktop\\temp.log' },
    INITIAL_VFS,
    [],
  );
  assert.equal(deleted.logKind, 'tool');
  assert.deepEqual(deleted.updatedTrash, ['C:\\Users\\user\\Desktop\\temp.log']);
  assert.equal(
    deleted.updatedVfs.some((e) => e.path.endsWith('temp.log')),
    false,
  );
});

test('executeVirtualTool writes, edits, reads, and normalizes relative paths', () => {
  assert.equal(normalizeWinPath('notes.txt'), 'C:\\Users\\user\\Desktop\\notes.txt');
  const created = executeVirtualTool(
    'write_file',
    { path: 'demo.txt', content: 'Привет мир' },
    INITIAL_VFS,
    [],
  );
  const edited = executeVirtualTool(
    'edit_file',
    { path: 'C:\\Users\\user\\Desktop\\demo.txt', old_text: 'мир', new_text: 'Альтрон' },
    created.updatedVfs,
    [],
  );
  const read = executeVirtualTool(
    'read_file',
    { path: 'C:\\Users\\user\\Desktop\\demo.txt' },
    edited.updatedVfs,
    [],
  );
  assert.equal(read.result, 'Привет Альтрон');
});

test('cleanTextForSpeech removes emojis, markdown, URLs, and directory prefixes', () => {
  assert.equal(
    cleanTextForSpeech('Открыт WhatsApp (whatsapp:// или web.whatsapp.com).'),
    'Открыт WhatsApp.',
  );
  assert.equal(
    cleanTextForSpeech('Готово! Открыт **WhatsApp** 🐼, файл `C:\\Users\\user\\Desktop\\demo.txt`.'),
    'Готово! Открыт WhatsApp, файл demo.txt.',
  );
  assert.equal(
    cleanTextForSpeech('Смотри: https://music.youtube.com/search?q=lana и **Lana Del Rey**'),
    'Смотри: и Lana Del Rey',
  );
});
