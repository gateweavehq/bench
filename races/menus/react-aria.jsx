import { Button, I18nProvider, Label, ListBox, ListBoxItem, Menu as AriaMenu, MenuItem, MenuTrigger, Popover, Select as AriaSelect, SelectValue } from "react-aria-components";
// React Aria takes the direction from the language.
export const Provider = ({ dir, children }) => <I18nProvider locale={dir === "rtl" ? "ar" : "en"}>{children}</I18nProvider>;
export const Menu = ({ items, onPick }) => <MenuTrigger><Button data-t="menu">Actions</Button><Popover className="list"><AriaMenu onAction={onPick}>{items.map((item) => <MenuItem key={item} id={item} data-t="item">{item}</MenuItem>)}</AriaMenu></Popover></MenuTrigger>;
export const Select = ({ items, value, onPick }) => <AriaSelect value={value} onChange={onPick}><Label>Country</Label><Button data-t="select"><SelectValue /></Button><Popover className="list"><ListBox>{items.map((item) => <ListBoxItem key={item} id={item} data-t="item">{item}</ListBoxItem>)}</ListBox></Popover></AriaSelect>;
