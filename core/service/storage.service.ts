import { isBrowser, messageService } from './index.service';
import * as model from '../model/model';

export class StorageService {
  storeLines = (name: string, lines: string[]) => {
    if (isBrowser) {
      return localStorage.setItem(name, lines.join('\n') ?? []);
    }
  };
  restoreLines = (name: string, init: string[]) => {
    if (!isBrowser) {
      return init;
    }
    try {
      return localStorage.getItem(name)?.replace(/\r/g, '').split('\n') ?? init;
    } catch (error) {
      messageService.error('Storage error ' + name, String(error));
      return init;
    }
  };

  storeObject = <T>(name: string, obj: T) => {
    if (isBrowser) {
      localStorage.setItem(name, JSON.stringify(obj));
    }
  };

  save = (persist: model.Persist) => {
    const { name, init } = persist.persist();
    const props = new Map(Object.entries(init));
    Object.entries(persist).forEach(([key, value]) => {
      if (props.has(key)) {
        props.set(key, value);
      }
    });
    if (isBrowser) {
      localStorage.setItem(name, JSON.stringify(Object.fromEntries(props)));
    }
  };
  load = (persist: model.Persist) => {
    if (!isBrowser) {
      return null;
    }
    try {
      const { name, init } = persist.persist();
      const restore = localStorage.getItem(name);
      if (restore) {
        const restored = JSON.parse(restore);
        const props = new Map(Object.entries(init));
        Object.entries(restored).forEach(([key, value]) => {
          if (props.has(key)) {
            props.set(key, value);
          }
        });
        Object.assign(persist, Object.fromEntries(props));
      } else {
        Object.assign(persist, init);
      }
    } catch (error) {
      messageService.error('Storage error ', String(error));
      return null;
    }
  };
}
