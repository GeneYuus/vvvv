import React from 'react';

/**
 * Custom-Designed Emerald Liquid-Glass SVG Iconography Suite
 * Engineered specifically for the hyperreal emerald liquid-glass aesthetic (#a9f2d5, #34d399, #05140e)
 * to replace text-heavy buttons with self-explanatory, distraction-free geometric icons.
 */

export const EmeraldGlassHomeSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    data-nav-silhouette-icon="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    {/* Shaded Interior Fills (0% fill-opacity when unselected, 100% over 350ms when selected) */}
    <path
      d="M 10 2.4 L 17.4 8.2 V 16.4 C 17.4 17.05 16.9 17.6 16.2 17.6 H 3.8 C 3.1 17.6 2.6 17.05 2.6 16.4 V 8.2 L 10 2.4 Z"
      fill="rgba(16, 185, 129, 0.28)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 10 3.6 L 15.8 8.4 V 15.8 H 4.2 V 8.4 L 10 3.6 Z"
      fill="rgba(169, 242, 213, 0.22)"
      stroke="none"
      className="qvault-nav-icon-shade-fill"
    />
    <path
      d="M 7.8 17.6 V 12.2 H 12.2 V 17.6 Z"
      fill="rgba(34, 211, 238, 0.26)"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    {/* Always-Visible Inner Roof & Apex Silhouette Lines */}
    <path
      d="M 10 2.4 L 10 11.2 M 6.4 8.6 L 10 5.8 L 13.6 8.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="qvault-nav-icon-contour-stroke"
    />
  </svg>
);

export const EmeraldGlassCatalogSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    data-nav-silhouette-icon="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    {/* Complete 3D Isometric Cube Outer Silhouette + Shaded Interior Fill */}
    <path
      d="M 10 2.2 L 17.2 6.2 V 13.8 L 10 17.8 L 2.8 13.8 V 6.2 L 10 2.2 Z"
      fill="rgba(16, 185, 129, 0.26)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 10 2.2 L 17.2 6.2 L 10 10.2 L 2.8 6.2 Z"
      fill="rgba(169, 242, 213, 0.30)"
      stroke="none"
      className="qvault-nav-icon-shade-fill"
    />
    <path
      d="M 10 10.2 L 17.2 6.2 V 13.8 L 10 17.8 Z"
      fill="rgba(34, 211, 238, 0.22)"
      stroke="none"
      className="qvault-nav-icon-shade-fill"
    />
    {/* Always-Visible Isometric Seam & Parcel Ribbon Silhouette Lines */}
    <path
      d="M 2.8 6.2 L 10 10.2 L 17.2 6.2 M 10 10.2 V 17.8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 6.4 4.2 L 13.6 8.2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      className="qvault-nav-icon-contour-stroke"
    />
  </svg>
);

export const EmeraldGlassMarginsSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    data-nav-silhouette-icon="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    {/* Complete 3-Column Margin Bars (Always-Visible Stroke Silhouette + 350ms Shaded Fill) */}
    <rect
      x="2.6"
      y="11.2"
      width="3.4"
      height="6.2"
      rx="0.9"
      fill="rgba(16, 185, 129, 0.28)"
      stroke="currentColor"
      strokeWidth="1.35"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <rect
      x="8.3"
      y="7.8"
      width="3.4"
      height="9.6"
      rx="0.9"
      fill="rgba(34, 211, 238, 0.30)"
      stroke="currentColor"
      strokeWidth="1.35"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <rect
      x="14.0"
      y="3.8"
      width="3.4"
      height="13.6"
      rx="0.9"
      fill="rgba(169, 242, 213, 0.36)"
      stroke="currentColor"
      strokeWidth="1.35"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    {/* Always-Visible Ascending Profit Trajectory Line */}
    <path
      d="M 3.2 8.2 L 8.6 4.6 L 12.2 5.4 L 16.6 2.2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="qvault-nav-icon-contour-stroke"
    />
  </svg>
);

export const EmeraldGlassCustomersSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    data-nav-silhouette-icon="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    {/* Complete Buyer Head, Shoulders & Diamond Badge Silhouette + 350ms Shaded Fill */}
    <circle
      cx="7.6"
      cy="6.6"
      r="2.8"
      fill="rgba(169, 242, 213, 0.32)"
      stroke="currentColor"
      strokeWidth="1.45"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 2.5 16.6 C 2.5 13.7 4.8 11.8 7.6 11.8 C 10.4 11.8 12.7 13.7 12.7 16.6 Z"
      fill="rgba(16, 185, 129, 0.26)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 13.8 4.4 L 16.4 7.0 L 13.8 9.6 L 11.2 7.0 Z"
      fill="rgba(34, 211, 238, 0.32)"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinejoin="round"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 13.4 12.2 C 15.6 12.5 17.4 14.2 17.5 16.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      className="qvault-nav-icon-contour-stroke"
    />
  </svg>
);

export const EmeraldGlassSettingsSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    data-nav-silhouette-icon="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    {/* Complete Hexagonal Vault Gear Outer Silhouette + Center Ring + 350ms Shaded Fill */}
    <path
      d="M 10 2.3 L 16.6 6.1 V 13.9 L 10 17.7 L 3.4 13.9 V 6.1 L 10 2.3 Z"
      fill="rgba(16, 185, 129, 0.26)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <circle
      cx="10"
      cy="10"
      r="2.9"
      fill="rgba(169, 242, 213, 0.34)"
      stroke="currentColor"
      strokeWidth="1.45"
      className="qvault-nav-icon-shade-fill qvault-nav-icon-contour-stroke"
    />
    <path
      d="M 10 2.3 V 5.2 M 10 14.8 V 17.7 M 3.4 6.1 L 5.9 7.5 M 14.1 12.5 L 16.6 13.9 M 16.6 6.1 L 14.1 7.5 M 5.9 12.5 L 3.4 13.9"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      className="qvault-nav-icon-contour-stroke"
    />
  </svg>
);

export const EmeraldGlassPdfStudioSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 4.4 2.4 H 12.2 L 16.0 6.2 V 16.6 C 16.0 17.2 15.5 17.6 14.9 17.6 H 4.4 C 3.8 17.6 3.4 17.2 3.4 16.6 V 3.4 C 3.4 2.8 3.8 2.4 4.4 2.4 Z"
      fill="rgba(16, 185, 129, 0.2)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <path
      d="M 12.0 2.4 V 6.4 H 16.0"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M 6.4 10.2 H 13.0 M 6.4 13.2 H 11.4"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassVaultFilesSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <rect
      x="2.6"
      y="3.2"
      width="14.8"
      height="13.6"
      rx="2.0"
      fill="rgba(16, 185, 129, 0.2)"
      stroke="currentColor"
      strokeWidth="1.45"
    />
    <path
      d="M 2.6 11.4 H 17.4"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
    <circle cx="6.2" cy="14.1" r="1.1" fill="currentColor" />
    <path
      d="M 10 5.4 L 12.4 7.6 L 10 9.8 L 7.6 7.6 Z"
      fill="rgba(169, 242, 213, 0.3)"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const EmeraldGlassAddProductSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 10 2.2 L 17.8 10 L 10 17.8 L 2.2 10 Z"
      fill="rgba(16, 185, 129, 0.22)"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M 10 6.2 V 13.8 M 6.2 10 H 13.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassTaxonomySlidersSvg: React.FC<{
  className?: string;
}> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 18 18"
    width="18"
    height="18"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 2.4 4.5 H 15.6 M 3.8 9.0 H 14.2 M 5.6 13.5 H 12.4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <rect
      x="5.0"
      y="3.0"
      width="3.0"
      height="3.0"
      rx="0.8"
      fill="#05140e"
      stroke="currentColor"
      strokeWidth="1.25"
    />
    <rect
      x="10.0"
      y="7.5"
      width="3.0"
      height="3.0"
      rx="0.8"
      fill="#05140e"
      stroke="#34d399"
      strokeWidth="1.25"
    />
  </svg>
);

export const EmeraldGlassSearchLensSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <circle
      cx="8.8"
      cy="8.8"
      r="5.6"
      fill="rgba(16, 185, 129, 0.18)"
      stroke="currentColor"
      strokeWidth="1.55"
    />
    <path
      d="M 6.5 6.8 C 7.2 5.9 8.4 5.5 9.6 5.7"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.78"
    />
    <path
      d="M 13.0 13.0 L 17.2 17.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassClearCloseSvg: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5',
}) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 4.2 4.2 L 11.8 11.8 M 11.8 4.2 L 4.2 11.8"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassDoseDropperSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 10 2.5 C 10 2.5 15.6 8.6 15.6 12.6 C 15.6 15.6 13.1 17.8 10 17.8 C 6.9 17.8 4.4 15.6 4.4 12.6 C 4.4 8.6 10 2.5 10 2.5 Z"
      fill="rgba(16, 185, 129, 0.24)"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinejoin="round"
    />
    <path
      d="M 10 9.6 V 14.4 M 7.6 12.0 H 12.4"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassSaleLedgerSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 10 2.2 L 17.4 10 L 10 17.8 L 2.6 10 Z"
      fill="rgba(251, 191, 36, 0.22)"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M 11.8 7.5 C 11.4 6.7 10.6 6.4 9.7 6.4 C 8.5 6.4 7.8 7.1 7.8 8.0 C 7.8 9.0 8.6 9.4 10.1 9.8 C 11.5 10.2 12.2 10.7 12.2 11.8 C 12.2 12.8 11.3 13.6 10.0 13.6 C 8.9 13.6 8.0 13.1 7.6 12.2 M 10 5.3 V 14.7"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const EmeraldGlassEditPencilSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 13.6 3.2 L 16.8 6.4 L 7.2 16.0 L 3.2 16.8 L 4.0 12.8 L 13.6 3.2 Z"
      fill="rgba(16, 185, 129, 0.2)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <path
      d="M 11.6 5.2 L 14.8 8.4"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassDeleteTrashSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 3.6 5.6 H 16.4 M 7.4 5.6 V 3.8 C 7.4 3.3 7.8 2.9 8.3 2.9 H 11.7 C 12.2 2.9 12.6 3.3 12.6 3.8 V 5.6"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M 5.2 5.6 L 6.0 16.2 C 6.05 16.9 6.6 17.4 7.3 17.4 H 12.7 C 13.4 17.4 13.95 16.9 14.0 16.2 L 14.8 5.6"
      fill="rgba(244, 63, 94, 0.2)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <path
      d="M 8.4 9.0 V 14.2 M 11.6 9.0 V 14.2"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassArchiveBoxSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <rect
      x="2.6"
      y="3.4"
      width="14.8"
      height="3.8"
      rx="1.0"
      fill="rgba(251, 191, 36, 0.24)"
      stroke="currentColor"
      strokeWidth="1.4"
    />
    <path
      d="M 4.0 7.2 V 15.8 C 4.0 16.5 4.6 17.0 5.3 17.0 H 14.7 C 15.4 17.0 16.0 16.5 16.0 15.8 V 7.2"
      fill="rgba(251, 191, 36, 0.14)"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M 8.0 11.2 H 12.0"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const EmeraldGlassSaveInPlaceSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 4.2 2.8 H 13.4 L 16.8 6.2 V 15.8 C 16.8 16.6 16.2 17.2 15.4 17.2 H 4.2 C 3.4 17.2 2.8 16.6 2.8 15.8 V 4.2 C 2.8 3.4 3.4 2.8 4.2 2.8 Z"
      fill="rgba(16, 185, 129, 0.24)"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <path
      d="M 6.4 2.8 V 7.2 H 13.0 V 2.8"
      fill="rgba(5, 20, 14, 0.72)"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path
      d="M 10 9.6 V 14.6 M 7.8 12.4 L 10 14.6 L 12.2 12.4"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CrimsonGlassQuickLockSvg: React.FC<{
  className?: string;
  isPinArmed?: boolean;
}> = ({ className = 'w-5 h-5', isPinArmed = false }) => (
  <svg
    viewBox="0 0 22 22"
    width="22"
    height="22"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <path
      d="M 7.2 9.4 V 6.6 C 7.2 4.4 8.9 2.7 11.0 2.7 C 13.1 2.7 14.8 4.4 14.8 6.6 V 9.4"
      stroke="#ffe4e6"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <rect
      x="4.4"
      y="9.4"
      width="13.2"
      height="9.8"
      rx="2.2"
      fill="rgba(159, 18, 57, 0.52)"
      stroke="#fecdd3"
      strokeWidth="1.55"
    />
    <path
      d="M 11.0 12.4 L 12.4 14.1 L 11.0 16.2 L 9.6 14.1 Z"
      fill={isPinArmed ? '#a9f2d5' : '#ffe4e6'}
    />
  </svg>
);

export const EmeraldGlassSidebarToggleSvg: React.FC<{
  className?: string;
  collapsed?: boolean;
}> = ({ className = 'w-4 h-4', collapsed = false }) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
    className={className}
  >
    <rect
      x="2.4"
      y="3.2"
      width="15.2"
      height="13.6"
      rx="2.2"
      fill="rgba(16, 185, 129, 0.14)"
      stroke="currentColor"
      strokeWidth="1.4"
    />
    <path
      d="M 7.6 3.4 V 16.6"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <rect
      x="2.9"
      y="3.7"
      width="4.5"
      height="12.6"
      rx="1.5"
      fill="rgba(169, 242, 213, 0.24)"
    />
    {collapsed ? (
      <path
        d="M 11.2 7.4 L 13.8 10 L 11.2 12.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ) : (
      <path
        d="M 13.4 7.4 L 10.8 10 L 13.4 12.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </svg>
);

