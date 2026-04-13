import React from 'react';
import ComingSoon from './ComingSoon';

export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        // You can log the error to an external service here
        console.error('ErrorBoundary caught error', error, info);
    }

    render() {
        if (this.state.hasError) {
            return <ComingSoon />;
        }
        return this.props.children;
    }
}
