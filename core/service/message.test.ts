import { describe, expect, jest, test } from 'bun:test';
import { configService, messageService } from './index.service.ts';
import { reaction, runInAction } from 'mobx';

describe('MessageService', () => {
  reaction(
    () => messageService.show,
    () => {
      console.log('show:' + messageService.show);
    }
  );
  const close = () => {
    messageService.closeAction();
  };

  test('display should set show to true and call resultHolder', () => {
    const callback = jest.fn();
    messageService.initialize(callback);
    const message = { name: 'test', title: 'Test', msg: 'This is a test' };
    messageService.display(message);
    expect(messageService.show).toBe(true);
    expect(messageService.activeMessage?.title).toBe('Test');
    expect(messageService.activeMessage?.content).toEqual({ kind: 'text', text: 'This is a test' });
    close();
    expect(callback).toHaveBeenCalledWith(message);
  });

  test('standard should set show to true and call resultHolder with the correct message', () => {
    const callback = jest.fn();
    messageService.initialize(callback);
    messageService.standard('about');
    expect(messageService.show).toBe(true);
    expect(messageService.activeMessage?.content.kind).toBe('about');
    expect(messageService.activeMessage?.buttons).toEqual([{ name: 'ok', label: 'Ok' }]);
    close();
    expect(callback).toHaveBeenCalledWith({
      name: 'about',
      title: 'About',
      msg: 'about',
    });
  });

  test('aboutAction should call standard with "about"', () => {
    const callback = jest.fn();
    messageService.initialize(callback);
    const standardSpy = jest.spyOn(messageService, 'standard');
    messageService.aboutAction();
    close();
    expect(standardSpy).toHaveBeenCalledWith('about');
  });

  test('error should call display with the correct message', () => {
    const callback = jest.fn();
    messageService.initialize(callback);
    const displaySpy = jest.spyOn(messageService, 'display');
    messageService.error('Error', 'This is an error');
    expect(messageService.activeMessage?.buttons).toEqual([{ name: 'ok', label: 'Ok' }]);
    close();
    expect(displaySpy).toHaveBeenCalledWith({
      name: 'error',
      title: 'Error',
      msg: 'This is an error',
    });
  });

  test('standard("end") builds player buttons and end content and respondAction invokes callback', () => {
    runInAction(() => {
      configService.game.white = 'Alice Smith';
      configService.game.black = 'Stockfish easy';
    });
    const replySpy = jest.fn();
    messageService.standard('end', replySpy);

    expect(messageService.show).toBe(true);
    expect(messageService.activeMessage?.content).toEqual({
      kind: 'end',
      heading: 'Who won?',
      imageSrc: '/png/win.png',
    });
    expect(messageService.activeMessage?.buttons).toEqual([
      { name: 'w', label: 'Alice', icon: 'king-white' },
      { name: 'draw', label: 'Draw', icon: 'draw' },
      { name: 'b', label: 'Stockfish', icon: 'king-black' },
    ]);

    messageService.respondAction('w');
    expect(messageService.show).toBe(false);
    expect(messageService.activeMessage).toBeNull();
    expect(replySpy).toHaveBeenCalledWith('w');
  });

  test('closeAction dismisses without calling callback', () => {
    const replySpy = jest.fn();
    messageService.standard('undo', replySpy);
    expect(messageService.activeMessage?.buttons.map(b => b.name)).toEqual(['y', 'n']);

    messageService.closeAction();
    expect(messageService.show).toBe(false);
    expect(messageService.activeMessage).toBeNull();
    expect(replySpy).not.toHaveBeenCalled();
  });
});
