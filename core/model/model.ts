import { runInAction } from 'mobx';

export interface ListItem {
  label: string;
  getName: () => string;
  getDescription: () => string;
  validate: () => string;
}

export interface Persist {
  persist: () => { name: string; init: object };
}

export const getProp = (obj: object, name: string) => {
  if (!obj) {
    console.log('Get object undefined:' + name);
    return '';
  }
  const prop = Object.entries(obj).find(([key, _value]) => key == name);
  if (!prop?.length) {
    console.log('Get cannot find:' + name);
    return '';
  }
  return prop[1];
};

function coerceValue(current: unknown, value: unknown): unknown {
  if (typeof current === 'boolean') {
    if (typeof value === 'boolean') return value;
    return String(value) === 'true';
  }
  if (typeof current === 'number') {
    if (typeof value === 'number') return value;
    const str = String(value).trim();
    if (str === '') return 0;
    const parsed = Number(str);
    return Number.isNaN(parsed) ? value : parsed;
  }
  return value;
}

export const setProp = (obj: object, name: string, value: unknown) => {
  if (!obj) {
    console.log('Set object undefined:' + name);
    return '';
  }
  const prop = Object.entries(obj).find(([key, _value]) => key == name);
  if (!prop?.length) {
    console.log('Set cannot find:' + name);
    return '';
  }
  const coerced = coerceValue(prop[1], value);
  return runInAction(() => Object.assign(obj, Object.fromEntries([[name, coerced]])));
};
