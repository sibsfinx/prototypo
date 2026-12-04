// @ts-nocheck
import React from 'react';

export default class FormError extends React.PureComponent<any, any> {
	render() {
		const {children, errorText} = this.props;

		return <div className="form-error">{children || errorText}</div>;
	}
}
