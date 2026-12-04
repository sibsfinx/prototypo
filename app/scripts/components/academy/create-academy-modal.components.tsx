// @ts-nocheck
import React from 'react';
import Modal from '../shared/modal.components';
import AcademyModal from './academy-modal.components';

export default class CreateAcademyModal extends React.PureComponent<any, any> {
	render() {
		return (
			<Modal propName={this.props.propName}>
				<div className="modal-container-content academy-modal">
					<AcademyModal />
				</div>
			</Modal>
		);
	}
}
