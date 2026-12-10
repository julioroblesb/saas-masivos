'use client';
import { IRootState } from '@/store';
import { toggleSidebar } from '@/store/themeConfigSlice';
import { useDispatch, useSelector } from 'react-redux';

const Overlay = () => {
  const themeConfig = useSelector((state: IRootState) => state.themeConfig);
  const dispatch = useDispatch();
  return (
    <>
      {/* sidebar menu overlay */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar menú"
        className={`${(!themeConfig.sidebar && 'hidden') || ''} fixed inset-0 z-50 bg-black/40 lg:hidden`}
        onClick={() => dispatch(toggleSidebar())}
      />
    </>
  );
};

export default Overlay;
