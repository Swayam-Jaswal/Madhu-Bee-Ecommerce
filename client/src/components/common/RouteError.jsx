import { isRouteErrorResponse, useRouteError } from 'react-router';
import { StoreLayout } from '@/components/layout/StoreLayout';
import { ErrorScreen } from '@/pages/NotFound';

// errorElement for the storefront routes: 404s render Not found, anything else the error state.
export function RouteError() {
  const error = useRouteError();
  const notFound = (isRouteErrorResponse(error) && error.status === 404) || error?.status === 404;
  if (!notFound && import.meta.env.DEV) console.error(error);
  return (
    <StoreLayout>
      <ErrorScreen kind={notFound ? 'not-found' : 'error'} />
    </StoreLayout>
  );
}
