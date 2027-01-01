import { DirectionProvider } from "@base-ui/react/direction-provider";
import { Menu as M } from "@base-ui/react/menu";
import { Select as S } from "@base-ui/react/select";
export const Provider = ({ dir, children }) => <DirectionProvider direction={dir}>{children}</DirectionProvider>;
export const Menu = ({ items, onPick }) => <M.Root><M.Trigger data-t="menu">Actions</M.Trigger><M.Portal><M.Positioner><M.Popup className="list">{items.map((item) => <M.Item key={item} data-t="item" onClick={() => onPick(item)}>{item}</M.Item>)}</M.Popup></M.Positioner></M.Portal></M.Root>;
export const Select = ({ items, value, onPick }) => <S.Root value={value} onValueChange={onPick}><S.Label>Country</S.Label><S.Trigger data-t="select"><S.Value /></S.Trigger><S.Portal><S.Positioner><S.Popup className="list"><S.List>{items.map((item) => <S.Item key={item} value={item} data-t="item"><S.ItemText>{item}</S.ItemText></S.Item>)}</S.List></S.Popup></S.Positioner></S.Portal></S.Root>;
