import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Breadcrumb, BreadcrumbItem } from '../Breadcrumb';

describe('Breadcrumb', () => {
  it('should render with children', () => {
    render(
      <Breadcrumb>
        <BreadcrumbItem href="/">Home</BreadcrumbItem>
        <BreadcrumbItem href="/products">Products</BreadcrumbItem>
        <BreadcrumbItem isCurrent>Details</BreadcrumbItem>
      </Breadcrumb>
    );

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Products')).toBeInTheDocument();
    expect(screen.getByText('Details')).toBeInTheDocument();
  });

  it('should render with items prop', () => {
    const items = [
      { label: 'Home', href: '/' },
      { label: 'Products', href: '/products' },
      { label: 'Details' },
    ];

    render(<Breadcrumb items={items} />);

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Products')).toBeInTheDocument();
    expect(screen.getByText('Details')).toBeInTheDocument();
  });

  it('should have nav with aria-label', () => {
    render(
      <Breadcrumb>
        <BreadcrumbItem>Home</BreadcrumbItem>
      </Breadcrumb>
    );

    const nav = screen.getByLabelText('Breadcrumb');
    expect(nav).toBeInTheDocument();
  });

  it('should render separators between items', () => {
    const { container } = render(
      <Breadcrumb>
        <BreadcrumbItem href="/">Home</BreadcrumbItem>
        <BreadcrumbItem>Current</BreadcrumbItem>
      </Breadcrumb>
    );

    const separators = container.querySelectorAll('[aria-hidden="true"]');
    expect(separators.length).toBeGreaterThan(0);
  });

  it('should mark current page with aria-current', () => {
    render(
      <Breadcrumb>
        <BreadcrumbItem href="/">Home</BreadcrumbItem>
        <BreadcrumbItem isCurrent>Current</BreadcrumbItem>
      </Breadcrumb>
    );

    const current = screen.getByText('Current');
    expect(current).toHaveAttribute('aria-current', 'page');
  });

  it('should render links with href', () => {
    render(
      <Breadcrumb>
        <BreadcrumbItem href="/">Home</BreadcrumbItem>
        <BreadcrumbItem href="/about">About</BreadcrumbItem>
      </Breadcrumb>
    );

    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink).toHaveAttribute('href', '/');
  });

  it('should show home icon when showHomeIcon is true', () => {
    render(
      <Breadcrumb showHomeIcon>
        <BreadcrumbItem>Current</BreadcrumbItem>
      </Breadcrumb>
    );

    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('should apply default variant styles via inline style', () => {
    const { container } = render(
      <Breadcrumb>
        <BreadcrumbItem>Home</BreadcrumbItem>
      </Breadcrumb>
    );

    const nav = container.querySelector('nav');
    // Now uses inline styles: display: inline-flex, alignItems: center
    expect(nav).toBeInTheDocument();
    expect(nav?.style.display).toBe('inline-flex');
    expect(nav?.style.alignItems).toBe('center');
  });

  it('should apply subtle variant styles via inline style', () => {
    const { container } = render(
      <Breadcrumb variant="subtle">
        <BreadcrumbItem>Home</BreadcrumbItem>
      </Breadcrumb>
    );

    const nav = container.querySelector('nav');
    expect(nav).toBeInTheDocument();
    // subtle variant has borderRadius
    expect(nav?.style.borderRadius).toBeTruthy();
  });

  it('should apply glass variant styles via inline style', () => {
    const { container } = render(
      <Breadcrumb variant="glass">
        <BreadcrumbItem>Home</BreadcrumbItem>
      </Breadcrumb>
    );

    const nav = container.querySelector('nav');
    expect(nav).toBeInTheDocument();
    // glass variant has backdropFilter
    expect(nav?.style.backdropFilter).toBeTruthy();
  });

  it('should render custom separator', () => {
    render(
      <Breadcrumb separator={<span>/</span>}>
        <BreadcrumbItem href="/">Home</BreadcrumbItem>
        <BreadcrumbItem>Current</BreadcrumbItem>
      </Breadcrumb>
    );

    expect(screen.getByText('/')).toBeInTheDocument();
  });

  it('applies caller classes, Dot and explicit style to the rendered hosts', () => {
    render(
      <Breadcrumb
        className="outline-offset-4"
        dot="p-2"
        style={{ paddingLeft: 20 }}
      >
        <BreadcrumbItem
          href="/products"
          className="underline"
          dot="mt-2"
          style={{ marginTop: 12 }}
        >
          Products
        </BreadcrumbItem>
        <BreadcrumbItem className="lowercase" dot="mt-2">
          Category
        </BreadcrumbItem>
        <BreadcrumbItem
          href="/details"
          isCurrent
          className="uppercase"
          dot="mt-2"
          style={{ marginTop: 16 }}
        >
          Details
        </BreadcrumbItem>
      </Breadcrumb>,
    );

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    const link = screen.getByRole('link', { name: 'Products' });
    const text = screen.getByText('Category');
    const current = screen.getByText('Details');
    expect(nav).toHaveClass('outline-offset-4');
    expect(nav).toHaveStyle({ paddingTop: '8px', paddingLeft: '20px' });
    expect(link).toHaveClass('underline');
    expect(link).toHaveStyle({ marginTop: '12px' });
    expect(text.tagName).toBe('SPAN');
    expect(text).toHaveClass('lowercase');
    expect(text).toHaveStyle({ marginTop: '8px' });
    expect(current.tagName).toBe('SPAN');
    expect(current).toHaveClass('uppercase');
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current).toHaveStyle({ marginTop: '16px' });
    expect(screen.getAllByRole('link')).toEqual([link]);
  });
});

describe('BreadcrumbItem', () => {
  it('should render text content', () => {
    render(<BreadcrumbItem>Item</BreadcrumbItem>);

    expect(screen.getByText('Item')).toBeInTheDocument();
  });

  it('should render as link when href provided', () => {
    render(<BreadcrumbItem href="/test">Link</BreadcrumbItem>);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/test');
  });

  it('should render as span when no href', () => {
    const { container } = render(<BreadcrumbItem>Text</BreadcrumbItem>);

    const span = container.querySelector('span');
    expect(span).toBeInTheDocument();
  });

  it('should apply current styles when isCurrent', () => {
    render(<BreadcrumbItem isCurrent>Current</BreadcrumbItem>);

    const current = screen.getByText('Current');
    expect(current).toHaveAttribute('aria-current', 'page');
    // Now uses inline style instead of className
    expect(current.style.fontWeight).toBe('500');
  });
});
