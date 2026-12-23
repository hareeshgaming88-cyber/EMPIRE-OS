import React from 'react';

export interface ImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  priority?: boolean;
}

export default function Image({ priority, ...props }: ImageProps) {
  return <img {...props} />;
}
