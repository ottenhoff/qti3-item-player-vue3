class AssociateInteractionWidget {

  constructor (container, options) {
    this.wrapper = container
    this.choicewrapper = this.wrapper.querySelector('.qti-associate-choice-list')
    this.pairwrapper = this.wrapper.querySelector('.qti-associate-pair-list')
    this.status = this.wrapper.querySelector('.qti-visually-hidden')

    this.processOptions(options)

    this.handleChoiceClick = this.handleChoiceClick.bind(this)
    this.handleChoiceKeydown = this.handleChoiceKeydown.bind(this)
    this.handleRemovePairClick = this.handleRemovePairClick.bind(this)

    this.choices = []
    this.associations = []
    this.selectedChoice = null
    this.isDisabled = false

    this.initializeChoices()
    this.restoreResponse(this.options.response)
    this.render()
    this.notifyReady()
    return this
  }

  options = {
    cardinality: 'single',
    maxAssociations: 1,
    response: null,
    onReady: null,
    onUpdate: null,
    onAssociationsLimit: null
  }

  processOptions (options) {
    if ('cardinality' in options) this.options.cardinality = options.cardinality
    if ('maxAssociations' in options) this.options.maxAssociations = options.maxAssociations
    if ('response' in options) this.options.response = options.response
    if ('onReady' in options) this.options.onReady = options.onReady
    if ('onUpdate' in options) this.options.onUpdate = options.onUpdate
    if ('onAssociationsLimit' in options) this.options.onAssociationsLimit = options.onAssociationsLimit
  }

  notifyReady () {
    if (this.options.onReady === null) return

    this.options.onReady({
        response: this.getResponse()
      })
  }

  notifyUpdate () {
    if (this.options.onUpdate === null) return

    this.options.onUpdate({
        response: this.computeResponse()
      })
  }

  notifyAssociationsLimit () {
    if (this.options.onAssociationsLimit === null) return

    this.options.onAssociationsLimit()
  }

  toggleDisable (isDisabled) {
    this.isDisabled = isDisabled

    this.choices.forEach((choice) => {
      choice.setAttribute('aria-disabled', isDisabled ? 'true' : 'false')
      if (isDisabled) {
        choice.classList.add('disabled')
      } else {
        choice.classList.remove('disabled')
      }
    })

    this.pairwrapper.querySelectorAll('button').forEach((button) => {
      button.disabled = isDisabled
    })
  }

  initializeChoices () {
    this.choices = Array.from(this.choicewrapper.querySelectorAll(':scope > .qti-simple-associable-choice'))

    this.choices.forEach((choice, index) => {
      choice.setAttribute('role', 'option')
      choice.setAttribute('tabindex', '0')
      choice.setAttribute('aria-selected', 'false')
      choice.setAttribute('data-order', index)
      choice.setAttribute('data-association-count', '0')
      choice.addEventListener('click', this.handleChoiceClick)
      choice.addEventListener('keydown', this.handleChoiceKeydown)
    })
  }

  handleChoiceClick (event) {
    if (this.isDisabled) return

    const choice = this.getClosestChoice(event.target)
    if (choice === null) return

    this.handleChoiceSelection(choice)
  }

  handleChoiceKeydown (event) {
    if (this.isDisabled) return

    if ((event.code !== 'Space') && (event.code !== 'Enter')) return

    const choice = this.getClosestChoice(event.target)
    if (choice === null) return

    event.preventDefault()
    event.stopPropagation()
    this.handleChoiceSelection(choice)
  }

  handleChoiceSelection (choice) {
    if (this.selectedChoice === null) {
      this.selectChoice(choice)
      return
    }

    if (this.selectedChoice === choice) {
      this.clearSelectedChoice()
      return
    }

    this.toggleAssociation(this.selectedChoice, choice)
    this.clearSelectedChoice()
  }

  handleRemovePairClick (event) {
    if (this.isDisabled) return

    const pair = event.currentTarget.dataset.pair
    this.removeAssociation(pair)
    this.render()
    this.notifyUpdate()
  }

  selectChoice (choice) {
    this.clearSelectedChoice()
    this.selectedChoice = choice
    choice.classList.add('selected')
    choice.setAttribute('aria-selected', 'true')
  }

  clearSelectedChoice () {
    if (this.selectedChoice === null) return

    this.selectedChoice.classList.remove('selected')
    this.selectedChoice.setAttribute('aria-selected', 'false')
    this.selectedChoice = null
  }

  toggleAssociation (choiceA, choiceB) {
    const pair = this.makePair(choiceA, choiceB)
    if (pair === null) return

    if (this.hasAssociation(pair)) {
      this.removeAssociation(pair)
      this.render()
      this.notifyUpdate()
      return
    }

    if (!this.canAddAssociation(choiceA, choiceB)) return

    this.associations.push(pair)
    this.render()
    this.notifyUpdate()
  }

  canAddAssociation (choiceA, choiceB) {
    if (this.isExceedingMaxAssociations()) {
      this.notifyAssociationsLimit()
      return false
    }

    if (!this.hasMatchingMatchGroup(choiceA, choiceB)) return false

    if (this.isChoiceFull(choiceA) || this.isChoiceFull(choiceB)) {
      this.notifyAssociationsLimit()
      return false
    }

    return true
  }

  isExceedingMaxAssociations () {
    if (this.options.maxAssociations === 0) return false

    return this.associations.length >= this.options.maxAssociations
  }

  isChoiceFull (choice) {
    const matchMax = choice.dataset.matchMax*1
    if (matchMax === 0) return false

    return this.countChoiceAssociations(choice.dataset.identifier) >= matchMax
  }

  hasMatchingMatchGroup (choiceA, choiceB) {
    if (choiceA === null || choiceB === null) return false
    return (choiceA.dataset.matchGroup === choiceB.dataset.matchGroup)
  }

  makePair (choiceA, choiceB) {
    if (choiceA === null || choiceB === null) return null
    if (choiceA.dataset.identifier === choiceB.dataset.identifier) return null

    const first = choiceA.dataset.order*1 <= choiceB.dataset.order*1 ? choiceA : choiceB
    const second = first === choiceA ? choiceB : choiceA

    return `${first.dataset.identifier} ${second.dataset.identifier}`
  }

  hasAssociation (pair) {
    return this.associations.includes(pair)
  }

  removeAssociation (pair) {
    const index = this.associations.indexOf(pair)
    if (index < 0) return

    this.associations.splice(index, 1)
  }

  getResponse () {
    return this.computeResponse()
  }

  computeResponse () {
    if (this.associations.length === 0) return null

    if (this.options.cardinality === 'single') return this.associations[0]

    return this.associations.slice()
  }

  restoreResponse (response) {
    if (response === null) return

    const responses = Array.isArray(response) ? response : [response]

    responses.forEach((pair) => {
      const restoredPair = this.normalizePair(pair)
      if (restoredPair === null) return
      if (this.hasAssociation(restoredPair)) return

      const choices = this.getChoicesFromPair(restoredPair)
      if (choices === null) return
      if (!this.canAddRestoredAssociation(choices[0], choices[1])) return

      this.associations.push(restoredPair)
    })
  }

  normalizePair (pair) {
    const identifiers = this.splitPair(pair)
    if (identifiers === null) return null

    const choiceA = this.findChoiceByIdentifier(identifiers[0])
    const choiceB = this.findChoiceByIdentifier(identifiers[1])
    if (choiceA === null || choiceB === null) return null

    return this.makePair(choiceA, choiceB)
  }

  splitPair (pair) {
    if (pair === null) return null

    const identifiers = pair.trim().split(/\s+/)
    if (identifiers.length !== 2) return null

    return identifiers
  }

  getChoicesFromPair (pair) {
    const identifiers = this.splitPair(pair)
    if (identifiers === null) return null

    const choiceA = this.findChoiceByIdentifier(identifiers[0])
    const choiceB = this.findChoiceByIdentifier(identifiers[1])
    if (choiceA === null || choiceB === null) return null

    return [choiceA, choiceB]
  }

  canAddRestoredAssociation (choiceA, choiceB) {
    if (!this.hasMatchingMatchGroup(choiceA, choiceB)) return false
    if (this.isChoiceFull(choiceA) || this.isChoiceFull(choiceB)) return false
    if (this.options.maxAssociations !== 0 && this.associations.length >= this.options.maxAssociations) return false

    return true
  }

  render () {
    this.renderChoices()
    this.renderPairList()
  }

  renderChoices () {
    this.choices.forEach((choice) => {
      const count = this.countChoiceAssociations(choice.dataset.identifier)
      choice.setAttribute('data-association-count', count)

      if (count > 0) {
        choice.classList.add('associated')
      } else {
        choice.classList.remove('associated')
      }

      if (choice !== this.selectedChoice) {
        choice.classList.remove('selected')
        choice.setAttribute('aria-selected', 'false')
      }
    })
  }

  renderPairList () {
    this.pairwrapper.innerHTML = ''

    this.associations.forEach((pair) => {
      const choices = this.getChoicesFromPair(pair)
      if (choices === null) return

      const item = document.createElement('li')
      const text = document.createElement('span')
      const button = document.createElement('button')

      text.classList.add('qti-associate-pair-text')
      text.textContent = `${this.getChoiceLabel(choices[0])} / ${this.getChoiceLabel(choices[1])}`

      button.type = 'button'
      button.textContent = 'Remove'
      button.setAttribute('aria-label', `Remove association ${text.textContent}`)
      button.setAttribute('data-pair', pair)
      button.addEventListener('click', this.handleRemovePairClick)

      item.appendChild(text)
      item.appendChild(button)
      this.pairwrapper.appendChild(item)
    })
  }

  countChoiceAssociations (identifier) {
    let count = 0

    this.associations.forEach((pair) => {
      const identifiers = this.splitPair(pair)
      if (identifiers === null) return
      if ((identifiers[0] === identifier) || (identifiers[1] === identifier)) {
        count += 1
      }
    })

    return count
  }

  findChoiceByIdentifier (identifier) {
    for (let i = 0; i < this.choices.length; i++) {
      if (this.choices[i].dataset.identifier === identifier) {
        return this.choices[i]
      }
    }

    return null
  }

  getChoiceLabel (choice) {
    const description = choice.querySelector('.choice-description')
    if (description === null) return choice.dataset.identifier

    const label = description.textContent.replace(/\s+/g, ' ').trim()
    return label.length > 0 ? label : choice.dataset.identifier
  }

  getClosestChoice (element) {
    if (!element) return null
    if (element.classList.contains('qti-simple-associable-choice')) return element

    return this.getClosestChoice(element.parentElement)
  }

  destroy () {
    if (this.choicewrapper !== null) {
      this.choices.forEach((choice) => {
        choice.removeEventListener('click', this.handleChoiceClick)
        choice.removeEventListener('keydown', this.handleChoiceKeydown)
      })
    }

    if (this.pairwrapper !== null) {
      this.pairwrapper.querySelectorAll('button').forEach((button) => {
        button.removeEventListener('click', this.handleRemovePairClick)
      })
      this.pairwrapper.innerHTML = ''
    }
  }

}

export default AssociateInteractionWidget
